"""End-to-end pipeline on synthetic presets (TRS §10: RI recovered within ±10%)."""
import numpy as np
import pytest

from analysis.pipeline import analyze
from config import Settings
from tests.synth import synth

# preset → (verdict, first reason code, counterfeit)
EXPECTED = {
    "new_tape_night": ("PASS", "ri_ok", False),
    "dark_night": ("PASS", "ri_ok", False),
    "new_tape_dusk": ("PASS", "ri_ok", False),
    "new_tape_day": ("PASS", "ri_ok", False),
    "aged_tape": ("PASS", "ri_ok", False),
    "faded_tape": ("MARGINAL", "ri_marginal", False),
    "worn_tape": ("FAIL", "ri_below_fail", False),
    "red_tape": ("PASS", "ri_ok", False),
    "red_tape_clipped": ("RETAKE", "tape_saturated", False),
    "fake_glossy": ("FAIL", "possible_counterfeit", True),
    "fake_red_matte": ("FAIL", "possible_counterfeit", True),
    "white_sticker": ("FAIL", "no_tape", False),
    "tape_with_gaps": ("FAIL", "coverage_gap", False),
    "two_strips": ("MARGINAL", "ri_marginal", False),
    "exposure_change": ("PASS", "ri_ok", False),
    "beam_falloff": ("PASS", "ri_ok", False),
    "tilted_ok": ("PASS", "ri_ok", False),
    "tilted_bad": ("RETAKE", "tilted", False),
    "too_close": ("RETAKE", "too_close", False),
    "too_far": ("RETAKE", "too_far", False),
    "blurred": ("RETAKE", "card_not_found", False),
    "card_saturated": ("RETAKE", "card_saturated", False),
}


@pytest.mark.parametrize("name", list(EXPECTED))
def test_preset_verdict(name):
    verdict, code, fake = EXPECTED[name]
    p = synth(name)
    r = analyze(p.frame_a, p.frame_f, focal_px=p.truth["focal_px"])
    assert r.verdict == verdict, r.reasons
    assert r.reasons[0].code == code
    assert r.counterfeit == fake
    if verdict in ("PASS", "MARGINAL", "FAIL") and code != "no_tape":
        assert len(r.strips) == len(p.truth["strips"])
        for s, t in zip(r.strips, p.truth["strips"]):
            assert s.ri_abs == pytest.approx(t["ri_true"], rel=0.10, abs=0.01)
            assert s.colour == t["color"]


def test_red_tape_normalised_by_colour():
    p = synth("red_tape")
    r = analyze(p.frame_a, p.frame_f)
    assert r.ri_tape_abs == pytest.approx(0.25, rel=0.1)
    assert r.ri_tape == pytest.approx(0.25 / 0.24, rel=0.1)
    # Without normalisation new red tape sits at the T_FAIL boundary (the problem this solves)
    raw = analyze(p.frame_a, p.frame_f, cfg=Settings(COLOR_NORMALISE_RI=False))
    assert raw.verdict in ("FAIL", "MARGINAL")


def test_gapped_strip_length():
    p = synth("tape_with_gaps")
    s = analyze(p.frame_a, p.frame_f).strips[0]
    assert s.length_mm == pytest.approx(630, rel=0.05)


def test_deterministic():
    p = synth("new_tape_dusk")
    a, b = analyze(p.frame_a, p.frame_f), analyze(p.frame_a, p.frame_f)
    assert a.ri_tape == b.ri_tape and a.verdict == b.verdict
    assert np.array_equal(a.debug.ri_map, b.debug.ri_map)


def test_downscales_large_input():
    p = synth("new_tape_dusk", image_size=(4000, 3000))
    r = analyze(p.frame_a, p.frame_f, focal_px=p.truth["focal_px"])
    assert r.quality["scale"] == 0.5 and r.verdict == "PASS"


def test_portrait_photo_distance_without_known_focal():
    p = synth("new_tape_dusk", image_size=(1500, 2000))
    r = analyze(p.frame_a, p.frame_f)
    assert r.verdict == "PASS", r.reasons
    assert r.pose.distance_m == pytest.approx(p.truth["card_distance_m"], rel=0.05)


def test_gain_correction_scales_ri():
    p = synth("new_tape_dusk")
    base, half = analyze(p.frame_a, p.frame_f), analyze(p.frame_a, p.frame_f, gain_correction=0.5)
    assert half.ri_tape == pytest.approx(base.ri_tape / 2, rel=0.01)


def test_blur_threshold_triggers():
    p = synth("new_tape_dusk", motion_blur_px=4.0)
    r = analyze(p.frame_a, p.frame_f, cfg=Settings(MAX_BLUR_SIGMA_PX=1.0))
    assert r.verdict == "RETAKE" and r.reasons[0].code == "blurred"


def test_size_mismatch():
    p = synth("new_tape_dusk")
    assert analyze(p.frame_a[:-2], p.frame_f).reasons[0].code == "size_mismatch"


def test_no_flash():
    p = synth("new_tape_dusk")
    r = analyze(p.frame_a, p.frame_a.copy())
    assert r.verdict == "RETAKE" and "no_flash" in [x.code for x in r.reasons]


def test_bad_reference():
    p = synth("new_tape_dusk")
    r = analyze(p.frame_a, p.frame_f, cfg=Settings(MIN_REF_GAIN=100.0))
    assert [x.code for x in r.reasons] == ["bad_reference"]


def test_card_missing_in_ambient_frame_when_not_dark():
    p = synth("new_tape_dusk")
    blank = np.full_like(p.frame_a, 128)
    assert analyze(blank, p.frame_f).reasons[0].code == "card_not_found_ambient"


def test_card_missing():
    blank = np.full((1500, 2000, 3), 128, np.uint8)
    assert analyze(blank, blank).reasons[0].code == "card_not_found"
