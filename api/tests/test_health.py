from fastapi.testclient import TestClient

from config import settings
from main import app

client = TestClient(app)


def test_health_ok_without_auth():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok", "version": settings.APP_VERSION}


def test_config_defaults_match_trs():
    # TRS §7 starting thresholds
    assert settings.T_SEG == 3.0
    assert settings.T_FAKE == 0.10
    assert settings.T_FAIL == 0.25
    assert settings.T_PASS == 0.50
    assert settings.MAX_GAP_MM == 50
    assert settings.MAX_TILT_DEG == 15
    assert settings.DIST_TOL_M == 0.3
