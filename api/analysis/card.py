"""Reference card geometry (TRS §3).

Single source of truth for marker and patch positions, shared by
`scripts/make_card.py`, `scripts/make_synthetic.py` and the analysis pipeline.
Card coordinates are in mm, origin top-left, x right, y down.
"""
from dataclasses import dataclass

import cv2
import numpy as np

from config import settings


@dataclass(frozen=True)
class Rect:
    x: float
    y: float
    w: float
    h: float

    def corners(self) -> np.ndarray:
        """4×2 float32 corners in ArUco order: TL, TR, BR, BL."""
        x, y, w, h = self.x, self.y, self.w, self.h
        return np.array([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], np.float32)

    def inset(self, d: float) -> "Rect":
        return Rect(self.x + d, self.y + d, self.w - 2 * d, self.h - 2 * d)


def card_rect() -> Rect:
    return Rect(0.0, 0.0, settings.CARD_W_MM, settings.CARD_H_MM)


def aruco_dictionary() -> cv2.aruco.Dictionary:
    return cv2.aruco.getPredefinedDictionary(getattr(cv2.aruco, settings.ARUCO_DICT))


def detector() -> cv2.aruco.ArucoDetector:
    p = cv2.aruco.DetectorParameters()
    p.minMarkerPerimeterRate = settings.ARUCO_MIN_PERIMETER_RATE
    p.adaptiveThreshWinSizeMin = settings.ARUCO_THRESH_WIN_MIN
    p.adaptiveThreshWinSizeMax = settings.ARUCO_THRESH_WIN_MAX
    p.adaptiveThreshWinSizeStep = settings.ARUCO_THRESH_WIN_STEP
    p.minDistanceToBorder = settings.ARUCO_MIN_DIST_TO_BORDER
    p.errorCorrectionRate = settings.ARUCO_ERROR_CORRECTION
    p.perspectiveRemoveIgnoredMarginPerCell = settings.ARUCO_IGNORED_MARGIN_PER_CELL
    p.cornerRefinementMethod = cv2.aruco.CORNER_REFINE_SUBPIX
    return cv2.aruco.ArucoDetector(aruco_dictionary(), p)


def marker_rects() -> dict[int, Rect]:
    m, s = settings.CARD_MARGIN_MM, settings.MARKER_MM
    w, h = settings.CARD_W_MM, settings.CARD_H_MM
    positions = [(m, m), (w - m - s, m), (w - m - s, h - m - s), (m, h - m - s)]
    return {i: Rect(x, y, s, s) for i, (x, y) in zip(settings.MARKER_IDS, positions)}


def marker_corners_mm() -> dict[int, np.ndarray]:
    return {i: r.corners() for i, r in marker_rects().items()}


def w_patch() -> Rect:
    return Rect(*settings.W_PATCH_XY_MM, settings.PATCH_MM, settings.PATCH_MM)


def r_patch() -> Rect:
    return Rect(*settings.R_PATCH_XY_MM, settings.PATCH_MM, settings.PATCH_MM)


def sample_rect(patch: Rect) -> Rect:
    """Inner region of a patch used for statistics."""
    return patch.inset(settings.PATCH_INSET_MM)


def marker_bits(marker_id: int) -> np.ndarray:
    """Boolean module grid incl. the black border; True = black."""
    d = aruco_dictionary()
    n = d.markerSize + 2
    return cv2.aruco.generateImageMarker(d, marker_id, n) < 128


# Material labels for rasterised cards.
PAPER, INK, PATCH_W, PATCH_R = 0, 1, 2, 3


def rasterize_card(px_per_mm: float) -> np.ndarray:
    """uint8 label map (PAPER/INK/PATCH_W/PATCH_R) of the card."""
    def px(v: float) -> int:
        return int(round(v * px_per_mm))

    out = np.full((px(settings.CARD_H_MM), px(settings.CARD_W_MM)), PAPER, np.uint8)
    for mid, r in marker_rects().items():
        bits = marker_bits(mid)
        n = bits.shape[0]
        cell = r.w / n
        for row in range(n):
            for col in range(n):
                if bits[row, col]:
                    x0, y0 = r.x + col * cell, r.y + row * cell
                    out[px(y0):px(y0 + cell), px(x0):px(x0 + cell)] = INK
    for patch, label in ((w_patch(), PATCH_W), (r_patch(), PATCH_R)):
        out[px(patch.y):px(patch.y + patch.h), px(patch.x):px(patch.x + patch.w)] = label
    return out
