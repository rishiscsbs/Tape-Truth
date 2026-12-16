"""Pose and distance (TRS §4.2, FR-3, FR-4)."""
from dataclasses import dataclass

import cv2
import numpy as np

from analysis import card
from analysis.types import Reason
from config import Settings, settings


@dataclass(frozen=True)
class Pose:
    distance_m: float  # camera → card centre
    tilt_deg: float  # card normal vs optical axis


def estimate_pose(markers: dict[int, np.ndarray], image_size: tuple[int, int],
                  focal_px: float) -> Pose:
    """solvePnP on all marker corners. image_size = (width, height)."""
    mm = card.marker_corners_mm()
    ids = sorted(markers)
    obj = np.concatenate([np.c_[mm[i], np.zeros(4)] for i in ids]).astype(np.float64) / 1000
    img = np.concatenate([markers[i] for i in ids]).astype(np.float64)
    w, h = image_size
    k = np.array([[focal_px, 0, w / 2], [0, focal_px, h / 2], [0, 0, 1]])
    ok, rvec, tvec = cv2.solvePnP(obj, img, k, None, flags=cv2.SOLVEPNP_IPPE)
    if not ok:
        raise ValueError("solvePnP failed")
    rot = cv2.Rodrigues(rvec)[0]
    c = card.card_rect()
    centre = rot @ np.array([c.w / 2000, c.h / 2000, 0.0]) + tvec.ravel()
    return Pose(float(np.linalg.norm(centre)), float(np.degrees(np.arccos(min(1.0, abs(rot[2, 2]))))))


def pose_reasons(pose: Pose, target_m: float, tol_m: float, max_tilt_deg: float) -> list[Reason]:
    reasons = []
    p = {"distance_m": round(pose.distance_m, 2), "target_m": target_m, "tol_m": tol_m}
    if pose.distance_m < target_m - tol_m:
        reasons.append(Reason("too_close", f"Too close ({pose.distance_m:.2f} m); move back to {target_m} m", p))
    elif pose.distance_m > target_m + tol_m:
        reasons.append(Reason("too_far", f"Too far ({pose.distance_m:.2f} m); move closer to {target_m} m", p))
    if pose.tilt_deg > max_tilt_deg:
        reasons.append(Reason("tilted", f"Tilted {pose.tilt_deg:.0f}° (max {max_tilt_deg:.0f}°); hold straight",
                              {"tilt_deg": round(pose.tilt_deg, 1), "max_deg": max_tilt_deg}))
    return reasons


def matched_distance_m(flash_gap_mm: float, cfg: Settings = settings) -> float:
    """Capture distance giving the standard observation angle for this phone (TRS §4.6)."""
    return flash_gap_mm / 1000 / float(np.tan(np.radians(cfg.OBSERVATION_ANGLE_DEG)))
