"""Cached synthetic pairs for tests (scripts/make_synthetic.py)."""
from dataclasses import replace
from functools import lru_cache

import cv2
import numpy as np

import make_synthetic as ms


@lru_cache(maxsize=64)
def synth(name: str, **overrides) -> ms.SyntheticPair:
    return ms.make_pair(replace(ms.PRESETS[name], **overrides))


def label_region(labels: np.ndarray, value: int, erode_px: int = 3) -> np.ndarray:
    m = (labels == value).astype(np.uint8)
    return cv2.erode(m, np.ones((2 * erode_px + 1,) * 2, np.uint8)).astype(bool)
