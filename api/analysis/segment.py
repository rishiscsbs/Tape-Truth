"""Tape segmentation and per-strip scores (TRS §4.4, FR-10..12).

Candidates = retro mask (G > T_SEG) OR colour mask (tape-coloured and at least
moderately bright vs W). Colour is read from the flash-only image white-balanced
by W, so it works at night when Frame A is black. Pieces lying on one line are
grouped into a strip (so gaps don't split a strip); strips must be elongated.
"""
from dataclasses import dataclass, field

import cv2
import numpy as np

from analysis.retro import RetroMaps
from config import Settings, settings


@dataclass
class Strip:
    colour: str  # white | yellow | red
    length_mm: float
    thickness_mm: float
    area_mm2: float
    ri: float  # median RI, colour-normalised if enabled (used for verdict)
    ri_p10: float
    ri_abs: float  # median RI vs the white reference patch
    counterfeit: bool
    hotspot: bool
    saturated_frac: float
    bbox: tuple[int, int, int, int]  # x, y, w, h in px
    mask: np.ndarray = field(repr=False, compare=False)
    core: np.ndarray | None = field(default=None, repr=False, compare=False)  # pixels scored for RI


@dataclass
class Segmentation:
    strips: list[Strip]
    candidate: np.ndarray = field(repr=False)


@dataclass
class _Piece:
    pts: np.ndarray  # N×2 (x, y)
    centre: np.ndarray
    axis: np.ndarray
    half_len: float
    thickness: float


def _kernel(mm: float, ppm: float) -> np.ndarray:
    k = max(1, int(round(mm * ppm)) | 1)
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k))


def _axis(pts: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    c = pts.mean(axis=0)
    if len(pts) < 2:
        return c, np.array([1.0, 0.0])
    evals, evecs = np.linalg.eigh(np.cov((pts - c).T))
    return c, evecs[:, np.argmax(evals)]


def _piece(pts: np.ndarray) -> _Piece:
    c, u = _axis(pts)
    proj = (pts - c) @ u
    (_, _), (w, h), _ = cv2.minAreaRect(pts.astype(np.float32))
    return _Piece(pts, c + u * (proj.max() + proj.min()) / 2, u,
                  (proj.max() - proj.min()) / 2, max(1.0, min(w, h)))


def _mergeable(a: _Piece, b: _Piece, max_gap_px: float, max_angle_deg: float) -> bool:
    cos = abs(float(a.axis @ b.axis))
    if np.degrees(np.arccos(min(1.0, cos))) > max_angle_deg:
        return False
    d = b.centre - a.centre
    along = abs(float(d @ a.axis))
    perp = abs(float(d @ np.array([-a.axis[1], a.axis[0]])))
    return perp < max(a.thickness, b.thickness) and along - a.half_len - b.half_len < max_gap_px


def candidate_mask(maps: RetroMaps, exclude: np.ndarray, ppm: float, cfg: Settings = settings) -> np.ndarray:
    sigma = max(0.5, cfg.COLOR_SMOOTH_MM * ppm)
    g_s = cv2.GaussianBlur(maps.g, (0, 0), sigma)
    rgb_s = cv2.GaussianBlur(maps.g_rgb, (0, 0), sigma)
    chroma = rgb_s / np.maximum(rgb_s.sum(axis=2, keepdims=True), 1e-6)
    r, g, b = chroma[..., 0], chroma[..., 1], chroma[..., 2]
    white = (chroma.max(axis=2) - chroma.min(axis=2) < cfg.NEUTRAL_MAX_SPREAD) & (g_s > cfg.CAND_MIN_G)
    yellow = (b < cfg.YELLOW_MAX_BLUE_CHROMA) & (r > 0.3) & (g > 0.3) & (g_s > cfg.CAND_MIN_G)
    red = (r > cfg.RED_MIN_CHROMA) & (g_s > cfg.CAND_MIN_G_RED)
    cand = ((maps.g > cfg.T_SEG) | white | yellow | red) & ~exclude
    m = cand.astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, _kernel(cfg.MORPH_OPEN_MM, ppm))
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, _kernel(cfg.MORPH_CLOSE_MM, ppm))
    return m.astype(bool) & ~exclude


def group_strips(mask: np.ndarray, ppm: float, cfg: Settings = settings) -> list[np.ndarray]:
    """Group collinear components; return masks of elongated groups (strips)."""
    n, lab, stats, _ = cv2.connectedComponentsWithStats(mask.astype(np.uint8), connectivity=8)
    min_px = cfg.MIN_COMPONENT_MM2 * ppm ** 2
    pieces, labels = [], []
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] < min_px:
            continue
        ys, xs = np.nonzero(lab == i)
        pieces.append(_piece(np.c_[xs, ys].astype(np.float64)))
        labels.append(i)

    parent = list(range(len(pieces)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    gap_px = cfg.MERGE_GAP_MM * ppm
    for i in range(len(pieces)):
        for j in range(i + 1, len(pieces)):
            if _mergeable(pieces[i], pieces[j], gap_px, cfg.MERGE_ANGLE_DEG):
                parent[find(j)] = find(i)

    groups: dict[int, list[int]] = {}
    for i in range(len(pieces)):
        groups.setdefault(find(i), []).append(i)

    strips = []
    for members in groups.values():
        pts = np.concatenate([pieces[i].pts for i in members])
        c, u = _axis(pts)
        proj = (pts - c) @ u
        length = proj.max() - proj.min()
        thickness = float(np.average([pieces[i].thickness for i in members],
                                     weights=[len(pieces[i].pts) for i in members]))
        if length / thickness < cfg.MIN_STRIP_ASPECT or len(pts) < cfg.MIN_STRIP_AREA_MM2 * ppm ** 2:
            continue
        strips.append(np.isin(lab, [labels[i] for i in members]))
    return strips


def classify_colour(g_rgb_pixels: np.ndarray, cfg: Settings = settings) -> str:
    v = np.median(g_rgb_pixels, axis=0)
    r, g, b = v / max(v.sum(), 1e-6)
    if r > cfg.RED_MIN_CHROMA:
        return "red"
    if b < cfg.YELLOW_MAX_BLUE_CHROMA and r > 0.3 and g > 0.3:
        return "yellow"
    return "white"


def score_strip(mask: np.ndarray, maps: RetroMaps, lin_f: np.ndarray, ppm: float,
                cfg: Settings = settings) -> Strip:
    g_med = float(np.median(maps.g[mask]))
    hot = mask & (maps.g > cfg.HOTSPOT_RATIO * max(g_med, 1e-6))
    hot_frac = hot.sum() / mask.sum()
    hotspot = bool(hot.any() and hot_frac < cfg.MAX_HOTSPOT_AREA_FRAC)
    core = cv2.erode(mask.astype(np.uint8), _kernel(2 * cfg.SCORE_INSET_MM, ppm)).astype(bool) & ~hot
    body = core if core.any() else mask & ~hot
    colour = classify_colour(maps.g_rgb[body], cfg)
    factor = cfg.COLOR_RI_FACTOR.get(colour, 1.0) if cfg.COLOR_NORMALISE_RI else 1.0
    ri_abs = maps.ri[body]
    ri_med = float(np.median(ri_abs)) / factor
    sat = float((lin_f[body].max(axis=1) >= cfg.SAT_LEVEL).mean())

    ys, xs = np.nonzero(mask)
    pts = np.c_[xs, ys].astype(np.float32)
    (_, _), (w, h), _ = cv2.minAreaRect(pts)
    c, u = _axis(pts.astype(np.float64))
    proj = (pts - c) @ u
    return Strip(
        colour=colour,
        length_mm=float((proj.max() - proj.min()) / ppm),
        thickness_mm=float(min(w, h) / ppm),
        area_mm2=float(mask.sum() / ppm ** 2),
        ri=ri_med,
        ri_p10=float(np.percentile(ri_abs, cfg.RI_PERCENTILE_LOW)) / factor,
        ri_abs=float(np.median(ri_abs)),
        counterfeit=ri_med < cfg.T_FAKE or hotspot,
        hotspot=hotspot,
        saturated_frac=sat,
        bbox=(int(xs.min()), int(ys.min()), int(xs.max() - xs.min() + 1), int(ys.max() - ys.min() + 1)),
        mask=mask,
        core=body,
    )


def segment(maps: RetroMaps, lin_f: np.ndarray, exclude: np.ndarray, ppm: float,
            cfg: Settings = settings) -> Segmentation:
    cand = candidate_mask(maps, exclude, ppm, cfg)
    strips = [score_strip(m, maps, lin_f, ppm, cfg) for m in group_strips(cand, ppm, cfg)]
    strips.sort(key=lambda s: (s.bbox[1], s.bbox[0]))
    return Segmentation(strips=strips, candidate=cand)
