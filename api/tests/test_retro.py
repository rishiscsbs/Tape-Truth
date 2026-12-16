import numpy as np
import pytest

import make_synthetic as ms
from analysis import preprocess as pp
from analysis.retro import retro_maps
from tests.synth import label_region, synth


def maps_for(name, **kw):
    p = synth(name, shake_deg=0.0, shake_mm=0.0, **kw)  # aligned frames: tests retro maths alone
    w, r = label_region(p.labels, ms.L_W), label_region(p.labels, ms.L_R)
    return p, retro_maps(pp.srgb_to_linear(p.frame_a), pp.srgb_to_linear(p.frame_f), w, r)


@pytest.mark.parametrize("name,kw", [
    ("new_tape_night", {}), ("new_tape_day", {}), ("faded_tape", {}), ("two_strips", {}),
    ("exposure_change", {}), ("fake_red_matte", {}),
])
def test_ri_matches_truth(name, kw):
    p, m = maps_for(name, **kw)
    for i, s in enumerate(p.truth["strips"]):
        ri = np.median(m.ri[label_region(p.labels, ms.L_STRIP0 + i)])
        assert ri == pytest.approx(s["ri_true"], rel=0.10, abs=0.01)


def test_reference_gain_and_white_balance():
    p, m = maps_for("new_tape_dusk")
    assert m.g_r == pytest.approx(ms.G_REF, rel=0.1)
    w = label_region(p.labels, ms.L_W)
    assert np.median(m.g_rgb[w], axis=0) == pytest.approx([1, 1, 1], rel=0.05)
    assert m.d_w == pytest.approx(ms.W_FLASH_LIN, rel=0.15)


def test_ambient_cancels():
    _, night = maps_for("new_tape_night")
    _, day = maps_for("new_tape_day")
    assert night.g_r == pytest.approx(day.g_r, rel=0.1)
