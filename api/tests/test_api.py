"""API: analyze, records, signing and public verify page (FR-17..21)."""
import cv2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlmodel import Session, select

from config import settings
from db import engine
from main import app
from models import Record
from tests.synth import synth

AUTH = {"Authorization": "Bearer test-token"}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def post(client, case="new_tape_dusk", headers=AUTH, **data):
    p = synth(case)
    files = {k: (f"{k}.jpg", cv2.imencode(".jpg", img)[1].tobytes(), "image/jpeg")
             for k, img in (("frame_a", p.frame_a), ("frame_f", p.frame_f))}
    return client.post("/api/analyze", files=files, data={"plate": "TN 01 AB 1234", **data}, headers=headers)


@pytest.fixture(scope="module")
def scans(client):
    """Three chained records: PASS, FAIL (fake), PASS."""
    return [post(client, c, captured_at=f"2026-01-0{i + 1}T10:00:00+05:30", plate=f"TN01AB000{i}").json()
            for i, c in enumerate(["new_tape_dusk", "fake_red_matte", "new_tape_dusk"])]


def test_auth_required(client):
    assert client.get("/api/records").status_code == 401
    assert post(client, headers={"Authorization": "Bearer wrong"}).status_code == 401


def test_analyze_and_detail(client, scans):
    assert [s["verdict"] for s in scans] == ["PASS", "FAIL", "PASS"]
    assert scans[1]["counterfeit"] is True
    d = client.get(f"/api/records/{scans[0]['record_id']}", headers=AUTH).json()
    assert d["captured_at"] == "2026-01-01T04:30:00.000+00:00"
    assert d["integrity"] == {"signature": True, "images": True, "chain": True, "valid": True}
    for url in (*d["images"].values(), *d["overlays"].values()):
        assert client.get(url).status_code == 401
        r = client.get(url, headers=AUTH)
        assert r.status_code == 200 and r.headers["content-type"] == "image/jpeg"


def test_result_scores_and_pdf(client, scans):
    s = scans[0]
    assert s["confidence"] == "HIGH" and s["visibility_m"] > 60 and s["coverage"]["gaps"] == []
    r = client.get(f"/api/records/{s['record_id']}/pdf", headers=AUTH)
    assert r.status_code == 200 and r.content.startswith(b"%PDF")
    assert r.content.count(b"/Type /Page\n") == 1  # one page


def test_list_filters(client, scans):
    def ids(**q):
        return [r["id"] for r in client.get("/api/records", params=q, headers=AUTH).json()]
    a, b, c = (s["record_id"] for s in scans)
    assert ids() == [c, b, a]
    assert ids(verdict="FAIL") == [b]
    assert ids(plate="tn01ab0002") == [c]
    assert ids(**{"from": "2026-01-02", "to": "2026-01-02"}) == [b]


def test_retake_not_stored(client, scans):
    before = len(client.get("/api/records", headers=AUTH).json())
    r = post(client, "too_far").json()
    assert r["verdict"] == "RETAKE" and r["record_id"] is None and r["reasons"][0]["code"] == "too_far"
    assert len(client.get("/api/records", headers=AUTH).json()) == before


@pytest.mark.parametrize("data", [{"plate": "<script>"}, {"zone": "roof"}, {"device_profile_id": "999"}, {"lat": "120"}])
def test_bad_input_rejected(client, data):
    assert post(client, **data).status_code == 422


def test_non_image_rejected(client):
    files = {k: ("x.jpg", b"not an image", "image/jpeg") for k in ("frame_a", "frame_f")}
    assert client.post("/api/analyze", files=files, data={"plate": "TN01AB1234"}, headers=AUTH).status_code == 422


def test_device_profile_distance(client):
    r = client.post("/api/devices", json={"model": "Pixel", "flash_gap_mm": 10}, headers=AUTH)
    assert r.status_code == 201 and r.json()["target_distance_m"] == pytest.approx(1.74, abs=0.01)
    # 5 m target → the 2 m synthetic capture is too close
    far = client.post("/api/devices", json={"model": "X", "flash_gap_mm": 10, "target_distance_m": 5}, headers=AUTH)
    res = post(client, device_profile_id=far.json()["id"]).json()
    assert res["reasons"][0]["code"] == "too_close"


def test_verify_page_public(client, scans):
    url = f"/verify/{scans[0]['record_id']}"
    r = client.get(url)
    assert r.status_code == 200 and "Signature valid" in r.text and "TN01AB0000" in r.text
    assert client.get(url, params={"lang": "hi"}).status_code == 200
    assert client.get(url + "/qr.png").content.startswith(b"\x89PNG")
    assert client.get("/verify/nope").status_code == 404


def _tampered(client, rid):
    return "Tampered" in client.get(f"/verify/{rid}").text


def test_tampering_detected(client, scans):
    """SRS §7.4: edited row, swapped photo and deleted predecessor all show as Tampered."""
    a, b, c = (s["record_id"] for s in scans)
    with Session(engine) as s:
        s.execute(text("UPDATE record SET verdict='PASS' WHERE id=:i"), {"i": b})
        s.commit()
    assert _tampered(client, b) and not _tampered(client, a) and not _tampered(client, c)

    with Session(engine) as s:
        path = settings.STORAGE_DIR / s.exec(select(Record).where(Record.id == a)).one().img_f_path
    original = path.read_bytes()
    path.write_bytes(original + b"x")
    assert _tampered(client, a)
    path.write_bytes(original)

    with Session(engine) as s:
        s.execute(text("DELETE FROM record WHERE id=:i"), {"i": b})
        s.commit()
    assert _tampered(client, c) and not _tampered(client, a)
