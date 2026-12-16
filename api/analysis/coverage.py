"""Reflective length and gaps along each strip (TRS §4.4 step 5, FR-13)."""
from dataclasses import dataclass, field

import numpy as np

from analysis.segment import Strip
from config import Settings, settings


@dataclass(frozen=True)
class Gap:
    strip: int
    start_m: float  # from the left (or top) end of the strip
    len_m: float


@dataclass(frozen=True)
class Coverage:
    length_m: float = 0.0  # total reflective length, gaps excluded
    gaps: list[Gap] = field(default_factory=list)


def _runs(flags: np.ndarray) -> list[tuple[int, int]]:
    """(start, length) of every run of True."""
    edges = np.flatnonzero(np.diff(np.r_[False, flags, False].astype(np.int8)))
    return [(int(a), int(b - a)) for a, b in zip(edges[::2], edges[1::2])]


def strip_profile(strip: Strip, ri_map: np.ndarray, ppm: float, cfg: Settings = settings) -> np.ndarray:
    """Median colour-normalised RI in 1 px steps along the strip axis."""
    ys, xs = np.nonzero(strip.mask)
    pts = np.c_[xs, ys].astype(np.float64)
    c = pts.mean(axis=0)
    evals, evecs = np.linalg.eigh(np.cov((pts - c).T))
    u = evecs[:, np.argmax(evals)]
    if u[np.argmax(np.abs(u))] < 0:
        u = -u  # left → right, or top → bottom
    proj = (pts - c) @ u
    along = np.arange(proj.min(), proj.max() + 1)
    half = strip.thickness_mm * ppm * cfg.COVERAGE_BAND_FRAC / 2
    across = np.arange(-half, half + 1)
    xy = c + along[:, None, None] * u + across[None, :, None] * np.array([-u[1], u[0]])
    h, w = ri_map.shape
    x = np.clip(np.round(xy[..., 0]).astype(int), 0, w - 1)
    y = np.clip(np.round(xy[..., 1]).astype(int), 0, h - 1)
    factor = strip.ri / max(strip.ri_abs, 1e-6)
    return np.median(ri_map[y, x], axis=1) * factor


def measure_coverage(strips: list[Strip], ri_map: np.ndarray, ppm: float, cfg: Settings = settings) -> Coverage:
    length_px, gaps = 0, []
    for i, s in enumerate(strips):
        dark = strip_profile(s, ri_map, ppm, cfg) < cfg.T_FAIL
        length_px += int((~dark).sum())
        gaps += [Gap(i, start / ppm / 1000, n / ppm / 1000)
                 for start, n in _runs(dark) if n / ppm > cfg.MAX_GAP_MM]
    return Coverage(length_px / ppm / 1000, gaps)
