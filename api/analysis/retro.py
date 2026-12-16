"""Retro-gain map (TRS §4.3, FR-10).

D = max(Y_f − Y_a, 0)       flash-only signal (ambient cancels)
G = D / median(D[W])        gain vs matte white (exposure cancels)
RI = G / median(G[R])       retro index vs new reference tape
"""
from dataclasses import dataclass

import numpy as np

from analysis.preprocess import luminance

EPS = 1e-6


@dataclass
class RetroMaps:
    d_w: float  # median flash-only signal on W (linear)
    g_r: float  # gain of the reference patch R
    g: np.ndarray  # H×W luminance gain
    ri: np.ndarray  # H×W retro index
    g_rgb: np.ndarray  # H×W×3 per-channel gain, white-balanced by W (for colour)


def retro_maps(lin_a: np.ndarray, lin_f: np.ndarray, w_mask: np.ndarray, r_mask: np.ndarray) -> RetroMaps:
    """lin_a must already be aligned to lin_f (linear RGB float)."""
    d_rgb = np.clip(lin_f - lin_a, 0, None)
    d = luminance(d_rgb)
    d_w = float(np.median(d[w_mask]))
    g = d / max(d_w, EPS)
    g_r = float(np.median(g[r_mask]))
    wb = np.maximum(np.median(d_rgb[w_mask], axis=0), EPS)
    return RetroMaps(d_w=d_w, g_r=g_r, g=g, ri=g / max(g_r, EPS), g_rgb=d_rgb / wb)
