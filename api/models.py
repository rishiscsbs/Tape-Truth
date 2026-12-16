"""Database tables (TRS §6)."""
from datetime import datetime, timezone

from sqlmodel import Field, SQLModel


def utc_iso(dt: datetime | None = None) -> str:
    """UTC ISO-8601 string. Stored as text so signed values survive the DB unchanged."""
    dt = dt or datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc).isoformat(timespec="milliseconds")


class DeviceProfile(SQLModel, table=True):
    """Per-phone calibration (FR-23)."""

    id: int | None = Field(default=None, primary_key=True)
    model: str
    flash_gap_mm: float
    target_distance_m: float
    gain_correction: float = 1.0
    created_at: str = Field(default_factory=utc_iso)


class Record(SQLModel, table=True):
    """Signed, hash-chained inspection record (FR-17, FR-18)."""

    seq: int = Field(primary_key=True)  # position in the chain, from 1
    id: str = Field(unique=True, index=True)
    plate: str = Field(index=True)
    zone: str
    vehicle_type: str | None = None
    captured_at: str = Field(index=True)
    received_at: str
    lat: float | None = None
    lon: float | None = None
    device_profile_id: int | None = None
    img_a_path: str  # relative to STORAGE_DIR
    img_f_path: str
    img_a_sha256: str
    img_f_sha256: str
    result_json: str
    verdict: str = Field(index=True)
    confidence: str | None = None
    app_version: str
    prev_hash: str = Field(unique=True)  # unique → the chain cannot fork
    record_hash: str
    signature: str
