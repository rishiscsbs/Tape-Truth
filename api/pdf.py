"""One-page PDF inspection report (FR-20)."""
import io
import json
from pathlib import Path
from xml.sax.saxutils import escape

from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas
from reportlab.platypus import Paragraph

from i18n import PDF_STRINGS as T
from models import Record

_COLOURS = {"PASS": "#15803d", "MARGINAL": "#b45309", "FAIL": "#b91c1c"}
_MAX_REASONS = 4


def _pct(v: float | None) -> str:
    return "-" if v is None else f"{v:.0%}"


def build_pdf(rec: Record, images: list[tuple[str, Path]], qr_png: bytes, valid: bool, url: str) -> bytes:
    """images: (caption, path) pairs drawn side by side; missing files are skipped."""
    res = json.loads(rec.result_json)
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    c.setTitle(f"{T['title']} {rec.plate}")
    w, h = A4
    x0, width = 18 * mm, w - 36 * mm
    y = h - 22 * mm
    c.setFont("Helvetica-Bold", 18)
    c.drawString(x0, y, T["title"])

    y -= 24 * mm
    c.setFillColor(HexColor(_COLOURS.get(rec.verdict, "#374151")))
    c.roundRect(x0, y, width, 18 * mm, 3 * mm, stroke=0, fill=1)
    c.setFillColor(white)
    c.setFont("Helvetica-Bold", 28)
    c.drawCentredString(w / 2, y + 6 * mm, rec.verdict)
    c.setFillColor(HexColor("#111111"))

    cov, vis, pose = res.get("coverage"), res.get("visibility_m"), res.get("pose")
    rows = [
        (T["plate"], rec.plate),
        (T["date"], rec.captured_at[:16].replace("T", " ") + " UTC"),
        (T["zone"], rec.zone),
        (T["gps"], "-" if rec.lat is None or rec.lon is None else f"{rec.lat:.5f}, {rec.lon:.5f}"),
        (T["ri"], f"{_pct(res.get('ri_tape'))} ({T['worst']} {_pct(res.get('ri_p10'))})"),
        (T["visibility"], "-" if vis is None else f"~{vis} m ({T['indicative']})"),
        (T["coverage"], "-" if not cov else f"{cov['length_m']:.2f} m, {T['gaps']}: {len(cov['gaps'])}"),
        (T["counterfeit"], T["yes"] if res["counterfeit"] else T["no"]),
        (T["confidence"], rec.confidence or "-"),
        (T["pose"], "-" if not pose else f"{pose['distance_m']} m, {pose['tilt_deg']}°"),
    ]
    y -= 9 * mm
    for label, value in rows:
        c.setFont("Helvetica", 10)
        c.drawString(x0, y, label)
        c.setFont("Helvetica-Bold", 10)
        c.drawString(x0 + 52 * mm, y, value)
        y -= 6 * mm

    qr = 34 * mm
    c.drawImage(ImageReader(io.BytesIO(qr_png)), x0 + width - qr, y + 22 * mm, qr, qr)

    style = getSampleStyleSheet()["BodyText"]
    for r in res["reasons"][:_MAX_REASONS]:
        p = Paragraph("&bull; " + escape(r["message"]), style)
        _, ph = p.wrap(width, 40 * mm)
        y -= ph
        p.drawOn(c, x0, y)

    y -= 6 * mm
    gap = 5 * mm
    iw = (width - gap * (len(images) - 1)) / max(len(images), 1)
    ih = min(75 * mm, y - 45 * mm)
    for i, (caption, path) in enumerate(images):
        x = x0 + i * (iw + gap)
        c.setFont("Helvetica", 9)
        c.drawString(x, y, caption)
        if path.is_file():
            c.drawImage(ImageReader(str(path)), x, y - ih - 2 * mm, iw, ih, preserveAspectRatio=True, anchor="nw")

    y = 34 * mm
    c.setFont("Helvetica-Bold", 10)
    c.setFillColor(HexColor("#15803d" if valid else "#b91c1c"))
    c.drawString(x0, y, T["valid"] if valid else T["tampered"])
    c.setFillColor(HexColor("#444444"))
    c.setFont("Helvetica", 7)
    for line in (f"{T['record']}: {rec.id}", f"SHA-256: {rec.record_hash}", url, T["note"]):
        y -= 4 * mm
        c.drawString(x0, y, line)
    c.showPage()
    c.save()
    return buf.getvalue()
