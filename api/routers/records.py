"""Record list, detail and images (FR-17, FR-21)."""
import json
from dataclasses import asdict
from datetime import date, datetime, time, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import FileResponse
from sqlmodel import select

from config import settings
from deps import RecordDep, SessionDep, verify_url
from models import Record, utc_iso
from routers.analyze import overlay_urls
from signing import check_record

router = APIRouter(prefix="/records")

_SUMMARY = ("id", "plate", "zone", "vehicle_type", "captured_at", "received_at", "lat", "lon", "verdict", "confidence")


def _summary(rec: Record) -> dict:
    return {k: getattr(rec, k) for k in _SUMMARY}


@router.get("")
def list_records(
    session: SessionDep,
    plate: str | None = None,
    verdict: Literal["PASS", "MARGINAL", "FAIL"] | None = None,
    from_: Annotated[date | None, Query(alias="from")] = None,
    to: date | None = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict]:
    """Newest first. `plate` matches any part; `from` / `to` are inclusive UTC dates."""
    q = select(Record)
    if plate:
        q = q.where(Record.plate.contains(plate.replace(" ", "").replace("-", "").upper(), autoescape=True))
    if verdict:
        q = q.where(Record.verdict == verdict)
    if from_:
        q = q.where(Record.captured_at >= utc_iso(datetime.combine(from_, time())))
    if to:
        q = q.where(Record.captured_at < utc_iso(datetime.combine(to + timedelta(days=1), time())))
    q = q.order_by(Record.captured_at.desc(), Record.seq.desc()).offset(offset).limit(limit)
    return [_summary(r) for r in session.exec(q)]


@router.get("/{record_id}")
def record_detail(rec: RecordDep, session: SessionDep, request: Request) -> dict:
    integrity = check_record(session, rec)
    base = f"/api/records/{rec.id}/images"
    return {
        **_summary(rec),
        "device_profile_id": rec.device_profile_id,
        "app_version": rec.app_version,
        "result": json.loads(rec.result_json),
        "images": {"frame_a_url": f"{base}/frame_a", "frame_f_url": f"{base}/frame_f"},
        "overlays": overlay_urls(rec.id),
        "img_a_sha256": rec.img_a_sha256,
        "img_f_sha256": rec.img_f_sha256,
        "prev_hash": rec.prev_hash,
        "record_hash": rec.record_hash,
        "signature": rec.signature,
        "integrity": {**asdict(integrity), "valid": integrity.valid},
        "verify_url": verify_url(request, rec.id),
        "qr_url": f"/verify/{rec.id}/qr.png",
    }


@router.get("/{record_id}/images/{name}")
def record_image(rec: RecordDep, name: Literal["frame_a", "frame_f", "mask", "heatmap"]) -> FileResponse:
    rel = {"frame_a": rec.img_a_path, "frame_f": rec.img_f_path}.get(name, f"{rec.id}/{name}.jpg")
    path = settings.STORAGE_DIR / rel
    if not path.is_file():
        raise HTTPException(404, "Image not found")
    return FileResponse(path)
