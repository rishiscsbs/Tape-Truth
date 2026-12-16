"""Tape-Truth API entry point. Run: `cd api && uvicorn main:app --reload`."""
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from db import init_db
from deps import require_inspector
from routers import analyze, devices, records, verify


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(title="Tape-Truth API", version=settings.APP_VERSION, lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (analyze.router, records.router, devices.router):
    app.include_router(r, prefix="/api", dependencies=[Depends(require_inspector)])
app.include_router(verify.router)  # public


@app.get("/api/health")
def health() -> dict:
    """Unauthenticated liveness check (TRS §5)."""
    return {"status": "ok", "version": settings.APP_VERSION}
