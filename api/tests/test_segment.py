import numpy as np

from analysis.segment import classify_colour, group_strips

PPM = 1.0  # 1 px per mm keeps the geometry readable


def canvas():
    return np.zeros((400, 900), bool)


def test_gapped_strip_is_one_strip():
    m = canvas()
    for x0, x1 in [(100, 250), (330, 500), (620, 730)]:  # gaps 80 and 120 mm
        m[100:150, x0:x1] = True
    strips = group_strips(m, PPM)
    assert len(strips) == 1 and strips[0].sum() == m.sum()


def test_parallel_strips_stay_separate():
    m = canvas()
    m[100:150, 100:700] = True
    m[250:300, 100:700] = True
    assert len(group_strips(m, PPM)) == 2


def test_square_and_specks_rejected():
    m = canvas()
    m[100:200, 100:200] = True  # aspect 1
    m[300:305, 300:305] = True  # speck
    assert group_strips(m, PPM) == []


def test_vertical_strip_accepted():
    m = canvas()
    m[20:380, 400:450] = True
    assert len(group_strips(m, PPM)) == 1


def test_classify_colour():
    assert classify_colour(np.array([[1.0, 1.0, 1.0]])) == "white"
    assert classify_colour(np.array([[1.0, 0.06, 0.06]])) == "red"
    assert classify_colour(np.array([[1.0, 0.8, 0.1]])) == "yellow"
