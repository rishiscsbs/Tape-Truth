"""Print a fresh Ed25519 signing key and inspector token for .env (FR-18, NFR-7)."""
import base64
import secrets

print("SIGNING_KEY_B64=" + base64.b64encode(secrets.token_bytes(32)).decode())
print("INSPECTOR_TOKEN=" + secrets.token_urlsafe(24))
