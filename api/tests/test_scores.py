"""Visibility, coverage and confidence (FR-13, FR-14, FR-16)."""
import pytest

from analysis.confidence import confidence
from analysis.pipeline import analyze
from analysis.pose import Pose
from analysis.visibility import visibility_m
from config import Settings
from tests.synth import synth


def run(name, **kw):
    p = synth(name)
    return analyze(p.frame_a, p.frame_f, **kw)


def test_visibility_model():
    assert visibility_m(0.22) == pytest.approx(37, abs=1)  # PRD §7 example
    assert visibility_m(1.0) == pytest.approx(2 * visibility_m(0.25))
    assert visibility_m(0.0) == 0
    assert visibility_m(1.0, Settings(HEADLAMP_I=1e6)) == 300  # cap


@pytest.mark.parametrize("pose,spread,hsrp,expected", [
    (Pose(2.0, 2), 1.5, False, "HIGH"),
    (Pose(2.28, 2), 1.5, False, "MEDIUM"),
    (Pose(2.0, 12), 1.5, False, "MEDIUM"),
    (Pose(2.0, 2), 4.0, False, "MEDIUM"),
    (Pose(2.0, 2), None, True, "MEDIUM"),
    (Pose(2.28, 12), 4.0, True, "LOW"),
])
def test_confidence_levels(pose, spread, hsrp, expected):
    assert confidence(pose, 2.0, spread, hsrp=hsrp) == expected


def test_good_tape_scores():
    r = run("new_tape_dusk")
    assert r.confidence == "HIGH" and r.coverage.gaps == []
    assert r.ri_p10 == pytest.approx(r.ri_tape, rel=0.15)  # uniform tape: no dark rim in the score
    assert r.coverage.length_m == pytest.approx(0.63, rel=0.05)
    assert r.visibility_m == pytest.approx(79, rel=0.06)


def test_gaps_measured_and_fail():
    r = run("tape_with_gaps")  # gaps: 80 mm at 150, 120 mm at 400
    assert [(g.start_m, g.len_m) for g in r.coverage.gaps] == [
        (pytest.approx(0.150, abs=0.01), pytest.approx(0.080, abs=0.01)),
        (pytest.approx(0.400, abs=0.01), pytest.approx(0.120, abs=0.01))]
    assert r.coverage.length_m == pytest.approx(0.43, rel=0.06)
    assert r.verdict == "FAIL" and "coverage_gap" in [x.code for x in r.reasons]


def test_gap_limit_is_configurable():
    assert run("tape_with_gaps", cfg=Settings(MAX_GAP_MM=200)).verdict == "PASS"


def test_retake_has_no_scores():
    r = run("too_far")
    assert r.visibility_m is None and r.coverage is None and r.confidence is None
