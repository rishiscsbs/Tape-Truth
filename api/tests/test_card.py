import cv2
import numpy as np

import make_card
from analysis import card
from config import settings


def _overlaps(a: card.Rect, b: card.Rect) -> bool:
    return a.x < b.x + b.w and b.x < a.x + a.w and a.y < b.y + b.h and b.y < a.y + a.h


def test_geometry_inside_card_and_disjoint():
    c = card.card_rect()
    rects = [*card.marker_rects().values(), card.w_patch(), card.r_patch()]
    for r in rects:
        assert r.x >= 0 and r.y >= 0 and r.x + r.w <= c.w and r.y + r.h <= c.h
    for i, a in enumerate(rects):
        for b in rects[i + 1:]:
            assert not _overlaps(a, b)


def test_marker_ids_and_corner_order():
    corners = card.marker_corners_mm()
    assert sorted(corners) == list(settings.MARKER_IDS)
    tl = corners[0]
    assert tl[1, 0] > tl[0, 0] and tl[3, 1] > tl[0, 1]  # TL→TR goes right, TL→BL goes down


def test_quiet_zone_at_least_one_module():
    module = settings.MARKER_MM / (card.aruco_dictionary().markerSize + 2)
    assert settings.CARD_MARGIN_MM >= module


def test_rasterized_card_markers_detected():
    img = np.where(card.rasterize_card(8) == card.INK, 15, 235).astype(np.uint8)
    assert make_card.detect_ids(img) == list(settings.MARKER_IDS)


def test_pdf_written(tmp_path):
    out = tmp_path / "card.pdf"
    make_card.draw_pdf(out)
    assert out.read_bytes()[:4] == b"%PDF"
