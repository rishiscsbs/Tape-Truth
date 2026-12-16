"""Overlay images for the result screen (TRS §5)."""
import cv2
import numpy as np

from config import Settings, settings


def mask_overlay(frame_bgr: np.ndarray, mask: np.ndarray, cfg: Settings = settings) -> np.ndarray:
    """Frame F with detected tape tinted green."""
    out = frame_bgr.copy()
    green = np.array([0, 255, 0], np.float32)
    a = cfg.OVERLAY_ALPHA
    out[mask] = (out[mask] * (1 - a) + green * a).astype(np.uint8)
    return out


def ri_heatmap(ri_map: np.ndarray, cfg: Settings = settings) -> np.ndarray:
    """RI per pixel; dark = no retro-reflection, bright = like new tape."""
    v = np.clip(ri_map / cfg.HEATMAP_MAX_RI, 0, 1) * 255
    return cv2.applyColorMap(v.astype(np.uint8), cv2.COLORMAP_INFERNO)
