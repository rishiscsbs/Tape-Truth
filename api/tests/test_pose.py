import pytest

from analysis import preprocess as pp
from analysis.pose import Pose, estimate_pose, pose_reasons
from config import settings
from tests.synth import synth


@pytest.mark.parametrize("name", ["new_tape_dusk", "tilted_ok", "tilted_bad", "too_close", "too_far"])
def test_pose_matches_truth(name):
    p = synth(name)
    h, w = p.frame_f.shape[:2]
    pose = estimate_pose(pp.detect_markers(p.frame_f), (w, h), p.truth["focal_px"])
    assert pose.distance_m == pytest.approx(p.truth["card_distance_m"], rel=0.03)
    assert pose.tilt_deg == pytest.approx(p.truth["tilt_deg"], abs=2.0)


def test_pose_reasons():
    t, tol, tilt = 2.0, settings.DIST_TOL_M, settings.MAX_TILT_DEG
    assert pose_reasons(Pose(2.1, 5.0), t, tol, tilt) == []
    assert [r.code for r in pose_reasons(Pose(1.5, 0.0), t, tol, tilt)] == ["too_close"]
    assert [r.code for r in pose_reasons(Pose(2.5, 0.0), t, tol, tilt)] == ["too_far"]
    assert [r.code for r in pose_reasons(Pose(2.5, 20.0), t, tol, tilt)] == ["too_far", "tilted"]
