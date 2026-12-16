"""Public verify page and QR code (FR-19). No inspector data, GPS or photos (NFR-6)."""
import io
from html import escape
from typing import Literal

import qrcode
from fastapi import APIRouter, Request, Response
from fastapi.responses import HTMLResponse

from deps import RecordDep, SessionDep, verify_url
from i18n import VERIFY_STRINGS
from signing import check_record

router = APIRouter(prefix="/verify")

_COLOURS = {"PASS": "#15803d", "MARGINAL": "#b45309", "FAIL": "#b91c1c"}
_PAGE = """<!doctype html><html lang="{lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>{title}</title>
<style>body{{font:18px system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111;background:#fff}}
.v{{color:#fff;background:{colour};font-size:40px;font-weight:700;text-align:center;padding:24px;border-radius:12px}}
.s{{border:3px solid {sig_colour};color:{sig_colour};font-weight:700;text-align:center;padding:14px;border-radius:12px;margin:16px 0}}
dt{{color:#555;font-size:15px}}dd{{margin:0 0 14px;font-size:22px}}small{{color:#555}}</style></head><body>
<h1>{title}</h1><div class="v">{verdict}</div><div class="s">{status}</div>
<dl><dt>{l_plate}</dt><dd>{plate}</dd><dt>{l_date}</dt><dd>{date}</dd></dl><small>{note}</small></body></html>"""


def qr_png(url: str) -> bytes:
    buf = io.BytesIO()
    qrcode.make(url).save(buf, format="PNG")
    return buf.getvalue()


@router.get("/{record_id}", response_class=HTMLResponse)
def verify_page(rec: RecordDep, session: SessionDep, lang: Literal["en", "ta", "hi"] = "en") -> str:
    t = VERIFY_STRINGS[lang]
    valid = check_record(session, rec).valid
    return _PAGE.format(
        lang=lang, title=t["title"], verdict=escape(t.get(rec.verdict, rec.verdict)),
        colour=_COLOURS.get(rec.verdict, "#374151"),
        status=t["valid"] if valid else t["tampered"], sig_colour="#15803d" if valid else "#b91c1c",
        l_plate=t["plate"], plate=escape(rec.plate), l_date=t["date"],
        date=escape(rec.captured_at[:16].replace("T", " ") + " UTC"), note=t["note"],
    )


@router.get("/{record_id}/qr.png")
def verify_qr(rec: RecordDep, request: Request) -> Response:
    return Response(qr_png(verify_url(request, rec.id)), media_type="image/png")
