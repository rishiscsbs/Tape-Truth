"""Tape-Truth API entry point. Run: `cd api && uvicorn main:app --reload`."""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings

app = FastAPI(title="Tape-Truth API", version=settings.APP_VERSION)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict:
    """Unauthenticated liveness check (TRS §5)."""
    return {"status": "ok", "version": settings.APP_VERSION}
