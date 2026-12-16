"""Indicative night-visibility distance (TRS §4.5, FR-14)."""
import math

from config import Settings, settings


def visibility_m(ri_abs: float, cfg: Settings = settings) -> float:
    """Distance (m) at which tape luminance R_A·I/d² drops to L_MIN, capped. Indicative only.

    ri_abs is RI vs the white reference, not colour-normalised: red tape really is dimmer.
    """
    r_a = max(ri_abs, 0.0) * cfg.R_A_REF
    return min(cfg.DV_CAP_M, math.sqrt(r_a * cfg.HEADLAMP_I / cfg.L_MIN))
