"""Generate the printable reference card (TRS §3).

Usage: python scripts/make_card.py [--out card/card.pdf]

Writes a vector A6 PDF (print at 100%, no scaling) and a PNG preview, then
checks that all 4 ArUco markers are detectable in the preview.
"""
import argparse
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO / "api"))

import cv2  # noqa: E402
import numpy as np  # noqa: E402
from reportlab.lib.colors import black, Color  # noqa: E402
from reportlab.lib.units import mm  # noqa: E402
from reportlab.pdfgen import canvas  # noqa: E402

from analysis import card  # noqa: E402
from config import settings  # noqa: E402

GREY = Color(0.6, 0.6, 0.6)
SCALE_BAR_MM = 50.0
PREVIEW_PX_PER_MM = 10.0


def draw_pdf(path: Path) -> None:
    w, h = settings.CARD_W_MM, settings.CARD_H_MM
    c = canvas.Canvas(str(path), pagesize=(w * mm, h * mm))
    c.setTitle("Tape-Truth reference card")

    def rect(x, y, rw, rh, fill=True, stroke=False):
        # card coords (y down) → PDF coords (y up)
        c.rect(x * mm, (h - y - rh) * mm, rw * mm, rh * mm, fill=int(fill), stroke=int(stroke))

    def text(x, y, s, size=6):
        c.setFont("Helvetica", size)
        c.drawCentredString(x * mm, (h - y) * mm, s)

    # Cut line
    c.setStrokeColor(GREY)
    c.setLineWidth(0.3)
    rect(0, 0, w, h, fill=False, stroke=True)

    # Markers (vector modules)
    c.setFillColor(black)
    for mid, r in card.marker_rects().items():
        bits = card.marker_bits(mid)
        n = bits.shape[0]
        cell = r.w / n
        for row in range(n):
            for col in range(n):
                if bits[row, col]:
                    rect(r.x + col * cell, r.y + row * cell, cell, cell)

    # Patch outlines 1 mm outside the patch so sampling regions stay clean
    wp, rp = card.w_patch(), card.r_patch()
    c.setStrokeColor(GREY)
    rect(wp.x - 1, wp.y - 1, wp.w + 2, wp.h + 2, fill=False, stroke=True)
    c.setDash(2, 1.5)
    rect(rp.x - 1, rp.y - 1, rp.w + 2, rp.h + 2, fill=False, stroke=True)
    c.setDash()

    c.setFillColor(black)
    cx = w / 2
    text(cx, 20, "TAPE-TRUTH REFERENCE CARD", 11)
    text(cx, 28, "Keep flat, clean and dry. Matte stock only.", 7)
    text(wp.x + wp.w / 2, wp.y + wp.h + 6, "W  (leave white)", 7)
    text(rp.x + rp.w / 2, rp.y + rp.h + 6, "R  (stick NEW certified tape)", 7)

    # Scale bar to check print scale
    bar_x, bar_y = cx - SCALE_BAR_MM / 2, h - 24
    rect(bar_x, bar_y, SCALE_BAR_MM, 1.5)
    text(cx, bar_y + 6, f"{SCALE_BAR_MM:.0f} mm - print at 100% (no scaling)", 7)

    c.showPage()
    c.save()


def render_preview(path: Path) -> np.ndarray:
    labels = card.rasterize_card(PREVIEW_PX_PER_MM)
    lut = np.array([235, 15, 250, 180], np.uint8)  # paper, ink, W, R
    img = lut[labels]
    cv2.imwrite(str(path), img)
    return img


def detect_ids(gray: np.ndarray) -> list[int]:
    _, ids, _ = card.detector().detectMarkers(gray)
    return sorted(ids.ravel().tolist()) if ids is not None else []


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--out", type=Path, default=REPO / "card" / "card.pdf")
    args = ap.parse_args()
    args.out.parent.mkdir(parents=True, exist_ok=True)

    draw_pdf(args.out)
    preview = args.out.with_name(args.out.stem + "_preview.png")
    ids = detect_ids(render_preview(preview))
    ok = ids == sorted(settings.MARKER_IDS)
    print(f"wrote {args.out} and {preview}; markers detected: {ids} -> {'OK' if ok else 'FAIL'}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
