"""Ed25519 signatures and hash chain (FR-18, TRS §6)."""
import base64
import hashlib
import json
from dataclasses import dataclass
from pathlib import Path

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from sqlmodel import Session, select

from config import settings
from models import Record

GENESIS = "0" * 64
_UNSIGNED = {"prev_hash", "record_hash", "signature"}


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def load_key(b64: str) -> Ed25519PrivateKey:
    """Raises ValueError if the key is missing or malformed."""
    return Ed25519PrivateKey.from_private_bytes(base64.b64decode(b64, validate=True))


def compute_hash(rec: Record) -> str:
    """sha256(canonical_json(fields without hashes/signature) + prev_hash)."""
    body = {k: getattr(rec, k) for k in Record.model_fields if k not in _UNSIGNED}
    canonical = json.dumps(body, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return sha256_hex((canonical + rec.prev_hash).encode("utf-8"))


def seal(rec: Record, key: Ed25519PrivateKey) -> None:
    """Fill record_hash and signature. `seq` and `prev_hash` must already be set."""
    rec.record_hash = compute_hash(rec)
    rec.signature = base64.b64encode(key.sign(bytes.fromhex(rec.record_hash))).decode()


def signature_ok(rec: Record, key: Ed25519PrivateKey) -> bool:
    if compute_hash(rec) != rec.record_hash:
        return False
    try:
        key.public_key().verify(base64.b64decode(rec.signature), bytes.fromhex(rec.record_hash))
    except (InvalidSignature, ValueError):
        return False
    return True


@dataclass(frozen=True)
class Integrity:
    signature: bool  # fields unchanged since signing
    images: bool  # stored photos match their signed hashes
    chain: bool  # previous record still present and linked

    @property
    def valid(self) -> bool:
        return self.signature and self.images and self.chain


def _file_matches(path: Path, digest: str) -> bool:
    return path.is_file() and sha256_hex(path.read_bytes()) == digest


def check_record(session: Session, rec: Record) -> Integrity:
    if rec.seq == 1:
        chain = rec.prev_hash == GENESIS
    else:
        prev = session.exec(select(Record).where(Record.seq == rec.seq - 1)).first()
        chain = prev is not None and rec.prev_hash == prev.record_hash
    root = settings.STORAGE_DIR
    return Integrity(
        signature=signature_ok(rec, load_key(settings.SIGNING_KEY_B64)),
        images=_file_matches(root / rec.img_a_path, rec.img_a_sha256)
        and _file_matches(root / rec.img_f_path, rec.img_f_sha256),
        chain=chain,
    )
