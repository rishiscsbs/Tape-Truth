"""POST /api/analyze: run the pipeline and store a signed record (FR-8..18)."""
import io
import json
import re
import threading
import uuid
from datetime import datetime
from typing import Annotated, Literal

import cv2
from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from PIL import Image
from sqlmodel import select

from analysis.pipeline import AnalysisResult, analyze
from analysis.preprocess import decode_image, downscale
from analysis.verdict import RETAKE
from config import settings
from deps import SessionDep, verify_url
from models import DeviceProfile, Record, utc_iso
from overlays import mask_overlay, ri_heatmap
from signing import GENESIS, load_key, seal, sha256_hex

router = APIRouter()
_chain_lock = threading.Lock()  # one writer at a time extends the chain

_FORMATS = {"JPEG": "jpg", "PNG": "png", "WEBP": "webp"}


def _round(v: float | None, n: int = 3) -> float | None:
    return None if v is None else round(v, n)


def result_payload(res: AnalysisResult) -> dict:
    """JSON-ready AnalysisResult (TRS §5), without URLs."""
    return {
        "verdict": res.verdict,
        "confidence": res.confidence,
        "reasons": [{"code": r.code, "message": r.message, "params": r.params} for r in res.reasons],
        "ri_tape": _round(res.ri_tape),
        "ri_p10": _round(res.ri_p10),
        "ri_tape_abs": _round(res.ri_tape_abs),
        "counterfeit": res.counterfeit,
        "tape_colour": res.tape_colour,
        "visibility_m": None if res.visibility_m is None else round(res.visibility_m),
        "visibility_indicative": True,  # always label as indicative in the UI
        "coverage": res.coverage and {
            "length_m": _round(res.coverage.length_m, 2),
            "gaps": [{"strip": g.strip, "start_m": _round(g.start_m, 2), "len_m": _round(g.len_m, 2)}
                     for g in res.coverage.gaps]},
        "pose": res.pose and {"distance_m": _round(res.pose.distance_m, 2), "tilt_deg": _round(res.pose.tilt_deg, 1)},
        "strips": [{"colour": s.colour, "length_mm": _round(s.length_mm, 0), "ri": _round(s.ri),
                    "ri_p10": _round(s.ri_p10), "counterfeit": s.counterfeit, "bbox": list(s.bbox)}
                   for s in res.strips],
    }


def overlay_urls(rid: str) -> dict:
    base = f"/api/records/{rid}/images"
    return {"mask_url": f"{base}/mask", "ri_heatmap_url": f"{base}/heatmap"}


def _read_image(upload: UploadFile) -> tuple[bytes, str]:
    """Upload bytes and file extension, rejecting oversized or non-image files."""
    limit = int(settings.MAX_UPLOAD_MB * 1024 * 1024)
    data = upload.file.read(limit + 1)
    if len(data) > limit:
        raise HTTPException(413, f"Image is larger than {settings.MAX_UPLOAD_MB:g} MB")
    try:
        with Image.open(io.BytesIO(data), formats=list(_FORMATS)) as im:
            fmt, (w, h) = im.format, im.size
    except (OSError, ValueError, Image.DecompressionBombError):
        raise HTTPException(422, "Images must be JPEG, PNG or WebP") from None
    if w * h > settings.MAX_IMAGE_MP * 1e6:
        raise HTTPException(413, f"Image is larger than {settings.MAX_IMAGE_MP:g} megapixels")
    return data, _FORMATS[fmt]


def normalise_plate(plate: str) -> str:
    """Upper-case, drop spaces / hyphens and validate (FR-7)."""
    p = re.sub(r"[\s-]", "", plate).upper()
    if not re.fullmatch(settings.PLATE_REGEX, p, re.ASCII):
        raise HTTPException(422, "Invalid plate number")
    return p


@router.post("/analyze")
def analyze_pair(
    request: Request,
    session: SessionDep,
    frame_a: Annotated[UploadFile, File(description="Flash OFF photo")],
    frame_f: Annotated[UploadFile, File(description="Flash ON photo")],
    plate: Annotated[str, Form()],
    zone: Annotated[Literal["rear", "side", "front"], Form()] = "rear",
    vehicle_type: Annotated[str | None, Form(max_length=40)] = None,
    device_profile_id: Annotated[int | None, Form()] = None,
    lat: Annotated[float | None, Form(ge=-90, le=90)] = None,
    lon: Annotated[float | None, Form(ge=-180, le=180)] = None,
    captured_at: Annotated[datetime | None, Form()] = None,
) -> dict:
    try:
        key = load_key(settings.SIGNING_KEY_B64)
    except ValueError:
        raise HTTPException(503, "SIGNING_KEY_B64 is not configured") from None
    plate = normalise_plate(plate)
    profile = None
    if device_profile_id is not None:
        profile = session.get(DeviceProfile, device_profile_id)
        if profile is None:
            raise HTTPException(422, "Unknown device_profile_id")
    (data_a, ext_a), (data_f, ext_f) = _read_image(frame_a), _read_image(frame_f)
    try:
        img_a, img_f = decode_image(data_a), decode_image(data_f)
    except ValueError:
        raise HTTPException(422, "Image could not be decoded") from None

    res = analyze(img_a, img_f,
                  target_distance_m=profile.target_distance_m if profile else None,
                  gain_correction=profile.gain_correction if profile else 1.0)
    payload = result_payload(res)
    if res.verdict == RETAKE:  # not a completed scan (FR-17): nothing stored
        return {**payload, "record_id": None, "verify_url": None, "overlays": None}

    rid = str(uuid.uuid4())
    folder = settings.STORAGE_DIR / rid
    folder.mkdir(parents=True)
    path_a, path_f = f"{rid}/frame_a.{ext_a}", f"{rid}/frame_f.{ext_f}"
    (settings.STORAGE_DIR / path_a).write_bytes(data_a)
    (settings.STORAGE_DIR / path_f).write_bytes(data_f)
    small_f, _ = downscale(img_f, settings.MAX_LONG_SIDE_PX)
    for name, img in (("mask", mask_overlay(small_f, res.debug.tape_mask)), ("heatmap", ri_heatmap(res.debug.ri_map))):
        (folder / f"{name}.jpg").write_bytes(cv2.imencode(".jpg", img)[1].tobytes())

    with _chain_lock:
        last = session.exec(select(Record).order_by(Record.seq.desc())).first()
        rec = Record(
            seq=last.seq + 1 if last else 1, id=rid, plate=plate, zone=zone, vehicle_type=vehicle_type,
            captured_at=utc_iso(captured_at), received_at=utc_iso(), lat=lat, lon=lon,
            device_profile_id=device_profile_id, img_a_path=path_a, img_f_path=path_f,
            img_a_sha256=sha256_hex(data_a), img_f_sha256=sha256_hex(data_f),
            result_json=json.dumps(payload, sort_keys=True), verdict=res.verdict,
            confidence=res.confidence, app_version=settings.APP_VERSION,
            prev_hash=last.record_hash if last else GENESIS, record_hash="", signature="",
        )
        seal(rec, key)
        session.add(rec)
        session.commit()
    return {**payload, "record_id": rid, "verify_url": verify_url(request, rid), "overlays": overlay_urls(rid)}
