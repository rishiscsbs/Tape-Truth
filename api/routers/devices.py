"""Device profiles (FR-23, TRS §4.6)."""
from typing import Annotated

from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlmodel import select

from analysis.pose import matched_distance_m
from deps import SessionDep
from models import DeviceProfile

router = APIRouter(prefix="/devices")


class DeviceIn(BaseModel):
    model: Annotated[str, Field(min_length=1, max_length=80)]
    flash_gap_mm: Annotated[float, Field(gt=0, le=100)]
    target_distance_m: Annotated[float | None, Field(gt=0, le=10)] = None  # default: from the gap
    gain_correction: Annotated[float, Field(gt=0, le=10)] = 1.0


@router.get("")
def list_devices(session: SessionDep) -> list[DeviceProfile]:
    return list(session.exec(select(DeviceProfile).order_by(DeviceProfile.id)))


@router.post("", status_code=201)
def create_device(body: DeviceIn, session: SessionDep) -> DeviceProfile:
    data = body.model_dump()
    data["target_distance_m"] = body.target_distance_m or round(matched_distance_m(body.flash_gap_mm), 2)
    profile = DeviceProfile(**data)
    session.add(profile)
    session.commit()
    session.refresh(profile)
    return profile
