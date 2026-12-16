"""Isolated storage, DB and secrets. Must run before `config` is imported."""
import base64
import os
import tempfile
from pathlib import Path

_tmp = Path(tempfile.mkdtemp(prefix="tape-truth-test-"))
os.environ.update(
    STORAGE_DIR=str(_tmp),
    DATABASE_URL=f"sqlite:///{(_tmp / 'test.db').as_posix()}",
    SIGNING_KEY_B64=base64.b64encode(bytes(range(32))).decode(),
    INSPECTOR_TOKEN="test-token",
    PUBLIC_BASE_URL="",
)
