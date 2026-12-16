import numpy as np
import pytest

from analysis.segment import Strip
from analysis.types import Reason
from analysis.verdict import FAIL, MARGINAL, PASS, RETAKE, decide


def strip(ri, counterfeit=False, hotspot=False):
    return Strip(colour="white", length_mm=600, thickness_mm=50, area_mm2=30000, ri=ri, ri_p10=ri * 0.8,
                 ri_abs=ri, counterfeit=counterfeit, hotspot=hotspot, saturated_frac=0.0,
                 bbox=(0, 0, 1, 1), mask=np.zeros((1, 1), bool))


@pytest.mark.parametrize("ri,expected,code", [
    (1.0, PASS, "ri_ok"), (0.50, PASS, "ri_ok"), (0.49, MARGINAL, "ri_marginal"),
    (0.25, MARGINAL, "ri_marginal"), (0.24, FAIL, "ri_below_fail"),
])
def test_thresholds(ri, expected, code):
    v = decide([], [strip(ri)])
    assert v.verdict == expected and v.reasons[0].code == code


def test_quality_failure_wins():
    q = [Reason("blurred", "x")]
    assert decide(q, [strip(1.0)]) == decide(q, [])
    assert decide(q, []).verdict == RETAKE


def test_no_tape_fails():
    v = decide([], [])
    assert v.verdict == FAIL and v.reasons[0].code == "no_tape"


def test_counterfeit_fails_even_if_other_strip_good():
    v = decide([], [strip(1.0), strip(0.05, counterfeit=True, hotspot=True)])
    assert v.verdict == FAIL and v.reasons[0].code == "possible_counterfeit"
    assert v.reasons[0].params["hotspot"] is True


def test_worst_strip_decides():
    assert decide([], [strip(0.9), strip(0.3)]).verdict == MARGINAL
