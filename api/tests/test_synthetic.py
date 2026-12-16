"""Checks that the synthetic generator (scripts/make_synthetic.py) is a valid test oracle."""
from dataclasses import replace
from functools import lru_cache

import cv2
import numpy as np
import pytest

import make_synthetic as ms
from analysis import card
from config import settings


@lru_cache
def pair(name: str, **overrides) -> ms.SyntheticPair:
    return ms.make_pair(replace(ms.PRESETS[name], **overrides))


def detect(bgr: np.ndarray) -> dict[int, np.ndarray]:
    corners, ids, _ = card.detector().detectMarkers(cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY))
    return {} if ids is None else {int(i): c[0] for i, c in zip(ids.ravel(), corners)}


def luminance(bgr: np.ndarray) -> np.ndarray:
    s = bgr[..., ::-1].astype(np.float64) / 255
    lin = np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
    return lin @ ms.LUMA


def region(labels: np.ndarray, value: int, erode_px: int = 3) -> np.ndarray:
    m = (labels == value).astype(np.uint8)
    return cv2.erode(m, np.ones((2 * erode_px + 1,) * 2, np.uint8)).astype(bool)


def test_deterministic():
    a = ms.make_pair(ms.PRESETS["new_tape_dusk"])
    b = ms.make_pair(ms.PRESETS["new_tape_dusk"])
    c = ms.make_pair(replace(ms.PRESETS["new_tape_dusk"], seed=1))
    assert np.array_equal(a.frame_a, b.frame_a) and np.array_equal(a.frame_f, b.frame_f)
    assert not np.array_equal(a.frame_f, c.frame_f)


def test_all_presets_have_valid_truth():
    for name, case in ms.PRESETS.items():
        assert len(case.strips) >= 1, name
        for s in case.strips:
            _, _, ri = ms.strip_materials(s)
            if s.kind == "retro":
                assert ri == pytest.approx(s.ri), name
            else:
                assert ri < settings.T_FAKE, name


@pytest.mark.parametrize("name,overrides", [
    ("new_tape_dusk", {"distance_m": 1.7}),
    ("new_tape_dusk", {}),
    ("new_tape_dusk", {"distance_m": 2.3}),
    ("new_tape_day", {}),
    ("tilted_ok", {}),
])
def test_markers_detected_in_both_frames(name, overrides):
    p = pair(name, **overrides)
    found_a, found_f = detect(p.frame_a), detect(p.frame_f)
    assert sorted(found_a) == sorted(found_f) == list(settings.MARKER_IDS)
    for mid, truth in p.truth["marker_corners_f"].items():
        err = np.linalg.norm(found_f[int(mid)] - np.array(truth), axis=1).max()
        assert err < 1.5, (mid, err)


@pytest.mark.parametrize("name", ["new_tape_night", "two_strips", "red_tape", "fake_red_matte"])
def test_ri_recoverable_from_pixels(name):
    """With aligned frames, TRS §4.3 maths on the encoded pixels recovers RI_true."""
    p = pair(name, shake_deg=0.0, shake_mm=0.0, ambient=0.02)
    d = np.clip(luminance(p.frame_f) - luminance(p.frame_a), 0, None)
    g = d / np.median(d[region(p.labels, ms.L_W)])
    g_r = np.median(g[region(p.labels, ms.L_R)])
    for i, s in enumerate(p.truth["strips"]):
        ri = np.median(g[region(p.labels, ms.L_STRIP0 + i)]) / g_r
        assert ri == pytest.approx(s["ri_true"], rel=0.05, abs=0.01), (i, ri, s["ri_true"])


def test_saturated_preset_clips_reference():
    p = pair("card_saturated")
    y = luminance(p.frame_f)
    clipped = (y[region(p.labels, ms.L_R)] >= settings.SAT_LEVEL).mean()
    assert clipped > settings.MAX_SAT_FRACTION


def test_blurred_preset_reduces_sharpness():
    # Denoise first: raw Laplacian variance is dominated by sensor noise at dusk.
    def sharpness(p):
        gray = cv2.GaussianBlur(cv2.cvtColor(p.frame_f, cv2.COLOR_BGR2GRAY), (0, 0), 1.0)
        return cv2.Laplacian(gray, cv2.CV_64F)[p.labels == ms.L_CARD].var()

    assert sharpness(pair("blurred")) < 0.65 * sharpness(pair("new_tape_dusk"))


def test_pose_truth():
    assert pair("new_tape_dusk").truth["tilt_deg"] == pytest.approx(0.0, abs=1e-6)
    assert pair("tilted_bad").truth["tilt_deg"] == pytest.approx(25.0, abs=1e-6)
    assert pair("too_far").truth["card_distance_m"] > 2.0 + settings.DIST_TOL_M
