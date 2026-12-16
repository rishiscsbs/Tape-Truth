"""Shared FastAPI dependencies."""
import hmac
from typing import Annotated

from fastapi import Depends, Header, HTTPException, Request
from sqlmodel import Session, select

from config import settings
from db import get_session
from models import Record

SessionDep = Annotated[Session, Depends(get_session)]


def require_inspector(authorization: Annotated[str, Header()] = "") -> None:
    """Bearer token check (NFR-7). Fails closed when no token is configured."""
    if not settings.INSPECTOR_TOKEN:
        raise HTTPException(503, "INSPECTOR_TOKEN is not configured")
    expected = f"Bearer {settings.INSPECTOR_TOKEN}"
    if not hmac.compare_digest(authorization.encode(), expected.encode()):
        raise HTTPException(401, "Invalid or missing inspector token", {"WWW-Authenticate": "Bearer"})


def get_record(record_id: str, session: SessionDep) -> Record:
    rec = session.exec(select(Record).where(Record.id == record_id)).first()
    if rec is None:
        raise HTTPException(404, "Record not found")
    return rec


RecordDep = Annotated[Record, Depends(get_record)]


def verify_url(request: Request, record_id: str) -> str:
    base = settings.PUBLIC_BASE_URL or str(request.base_url)
    return f"{base.rstrip('/')}/verify/{record_id}"
