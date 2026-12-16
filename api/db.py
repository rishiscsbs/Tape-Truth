"""SQLite engine and session dependency (TRS §1)."""
from collections.abc import Iterator
from pathlib import Path

from sqlmodel import Session, SQLModel, create_engine

import models  # noqa: F401  (registers tables)
from config import settings

engine = create_engine(settings.DATABASE_URL, connect_args={"check_same_thread": False})


def init_db() -> None:
    settings.STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    if engine.url.database:
        Path(engine.url.database).parent.mkdir(parents=True, exist_ok=True)
    SQLModel.metadata.create_all(engine)


def get_session() -> Iterator[Session]:
    with Session(engine) as session:
        yield session
