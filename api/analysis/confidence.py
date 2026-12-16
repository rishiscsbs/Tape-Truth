"""Confidence level (TRS §4.8, FR-16)."""
from analysis.pose import Pose
from config import Settings, settings

LEVELS = ("LOW", "MEDIUM", "HIGH")


def confidence(pose: Pose, target_m: float, ri_spread: float | None, *, hsrp: bool = False,
               cfg: Settings = settings) -> str:
    """Start HIGH, drop one level per weakness, floor LOW. ri_spread = p90 / p10 of tape RI."""
    drops = sum((
        abs(pose.distance_m - target_m) > cfg.CONF_DIST_EDGE_FRAC * cfg.DIST_TOL_M,
        pose.tilt_deg > cfg.CONF_TILT_DEG,
        ri_spread is not None and ri_spread > cfg.CONF_RI_SPREAD,
        hsrp,
    ))
    return LEVELS[max(0, len(LEVELS) - 1 - drops)]
