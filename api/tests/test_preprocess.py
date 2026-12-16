import cv2
import numpy as np
import pytest

import make_synthetic as ms
from analysis import card
from analysis import preprocess as pp
from config import settings
from tests.synth import label_region, synth


def test_srgb_roundtrip():
    lin = np.linspace(0, 1, 256, dtype=np.float32).reshape(16, 16, 1).repeat(3, axis=2)
    back = pp.srgb_to_linear(cv2.cvtColor(ms.srgb_encode(lin), cv2.COLOR_RGB2BGR))
    assert np.abs(back - lin).max() < 0.01


def test_luminance_weights_sum_to_one():
    assert pp.luminance(np.ones((1, 1, 3), np.float32))[0, 0] == pytest.approx(1.0)


def test_downscale():
    big = np.zeros((3000, 4000, 3), np.uint8)
    small, s = pp.downscale(big, 2000)
    assert small.shape[:2] == (1500, 2000) and s == 0.5
    same, s1 = pp.downscale(small, 2000)
    assert same is small and s1 == 1.0


def test_decode_image():
    img = np.full((10, 20, 3), 128, np.uint8)
    ok, buf = cv2.imencode(".png", img)
    assert np.array_equal(pp.decode_image(buf.tobytes()), img)
    with pytest.raises(ValueError):
        pp.decode_image(b"not an image")


def test_frame_homography_matches_truth():
    p = synth("new_tape_dusk")
    mk_a, mk_f = pp.detect_markers(p.frame_a), pp.detect_markers(p.frame_f)
    assert pp.has_all_markers(mk_a) and pp.has_all_markers(mk_f)
    h, err = pp.frame_homography(mk_a, mk_f)
    assert err < 1.0
    h_true = np.array(p.truth["H_f"]) @ np.linalg.inv(np.array(p.truth["H_a"]))
    pts = np.concatenate(list(mk_a.values()))[None].astype(np.float64)
    diff = cv2.perspectiveTransform(pts, h) - cv2.perspectiveTransform(pts, h_true)
    assert np.abs(diff).max() < 1.0


def test_card_homography_and_scale():
    p = synth("new_tape_dusk")
    h, err = pp.card_homography(pp.detect_markers(p.frame_f))
    assert err < 1.0
    assert pp.px_per_mm(h) == pytest.approx(p.truth["px_per_mm"], rel=0.05)
    w = pp.card_rect_mask(p.labels.shape, h, card.sample_rect(card.w_patch()))
    assert (p.labels[w] == ms.L_W).mean() > 0.99


def test_has_all_markers():
    assert not pp.has_all_markers({0: None, 1: None, 2: None})
    assert pp.has_all_markers({i: None for i in settings.MARKER_IDS})


def test_blur_metric_monotonic_and_light_independent():
    def sigma(**kw):
        p = synth("new_tape_dusk", **kw)
        mk = pp.detect_markers(p.frame_f)
        return pp.blur_sigma(p.frame_f, pp.markers_mask(p.labels.shape, mk), settings.BLUR_DENOISE_SIGMA_PX)

    s0, s2, s4 = sigma(), sigma(motion_blur_px=2.0), sigma(motion_blur_px=4.0)
    assert s0 < s2 < s4
    assert abs(sigma(ambient=0.02) - sigma(ambient=0.35)) < 0.3


def test_blur_metric_flat_region_is_inf():
    flat = np.full((20, 20, 3), 100, np.uint8)
    assert pp.blur_sigma(flat, np.ones((20, 20), bool), 1.0) == float("inf")


def test_saturation_fraction():
    sat = synth("card_saturated")
    ok = synth("new_tape_dusk")
    r_sat = label_region(sat.labels, ms.L_R)
    r_ok = label_region(ok.labels, ms.L_R)
    assert pp.saturation_fraction(pp.srgb_to_linear(sat.frame_f), r_sat, settings.SAT_LEVEL) > 0.5
    assert pp.saturation_fraction(pp.srgb_to_linear(ok.frame_f), r_ok, settings.SAT_LEVEL) == 0.0
    assert pp.saturation_fraction(np.zeros((2, 2, 3)), np.zeros((2, 2), bool), 0.98) == 0.0
