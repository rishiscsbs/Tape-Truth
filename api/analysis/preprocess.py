"""Pre-processing (TRS §4.1, FR-8, FR-9): decode, linearise, markers, alignment, quality."""
import cv2
import numpy as np

from analysis import card

LUMA = np.array([0.2126, 0.7152, 0.0722], np.float32)


def decode_image(data: bytes) -> np.ndarray:
    img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("not a decodable image")
    return img


def downscale(bgr: np.ndarray, max_long_side: int) -> tuple[np.ndarray, float]:
    """Shrink so the long side ≤ max_long_side (NFR-1). Returns (image, scale)."""
    long_side = max(bgr.shape[:2])
    if long_side <= max_long_side:
        return bgr, 1.0
    s = max_long_side / long_side
    return cv2.resize(bgr, None, fx=s, fy=s, interpolation=cv2.INTER_AREA), s


def srgb_to_linear(bgr: np.ndarray) -> np.ndarray:
    """8-bit BGR → linear RGB float32 in [0, 1]."""
    s = bgr[..., ::-1].astype(np.float32) / 255.0
    return np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4).astype(np.float32)


def luminance(lin_rgb: np.ndarray) -> np.ndarray:
    return lin_rgb @ LUMA


def detect_markers(bgr: np.ndarray) -> dict[int, np.ndarray]:
    """{marker id: 4×2 corners (TL, TR, BR, BL)} for card markers found."""
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)
    corners, ids, _ = card.detector().detectMarkers(gray)
    if ids is None:
        return {}
    wanted = set(card.marker_rects())
    return {int(i): c[0].astype(np.float32) for i, c in zip(ids.ravel(), corners) if int(i) in wanted}


def has_all_markers(markers: dict[int, np.ndarray]) -> bool:
    return set(markers) == set(card.marker_rects())


def _homography(src: np.ndarray, dst: np.ndarray) -> tuple[np.ndarray, float]:
    h, _ = cv2.findHomography(src, dst, 0)
    proj = cv2.perspectiveTransform(src[None].astype(np.float64), h)[0]
    return h, float(np.linalg.norm(proj - dst, axis=1).mean())


def frame_homography(src: dict[int, np.ndarray], dst: dict[int, np.ndarray]) -> tuple[np.ndarray, float]:
    """Homography src image → dst image from shared markers, with mean reprojection error (px)."""
    ids = sorted(set(src) & set(dst))
    return _homography(np.concatenate([src[i] for i in ids]), np.concatenate([dst[i] for i in ids]))


def card_homography(markers: dict[int, np.ndarray]) -> tuple[np.ndarray, float]:
    """Homography card mm → image px."""
    mm = card.marker_corners_mm()
    ids = sorted(markers)
    return _homography(np.concatenate([mm[i] for i in ids]), np.concatenate([markers[i] for i in ids]))


def px_per_mm(h_card: np.ndarray) -> float:
    """Local scale of the card homography at the card centre."""
    c = card.card_rect()
    pts = np.array([[[c.w / 2, c.h / 2], [c.w / 2 + 1, c.h / 2], [c.w / 2, c.h / 2 + 1]]], np.float64)
    p = cv2.perspectiveTransform(pts, h_card)[0]
    (ax, ay), (bx, by) = p[1] - p[0], p[2] - p[0]
    return float(np.sqrt(abs(ax * by - ay * bx)))


def warp(img: np.ndarray, h: np.ndarray, shape: tuple[int, int]) -> np.ndarray:
    return cv2.warpPerspective(img, h, (shape[1], shape[0]), flags=cv2.INTER_LINEAR,
                               borderMode=cv2.BORDER_REPLICATE)


def polygon_mask(shape: tuple[int, int], pts: np.ndarray) -> np.ndarray:
    m = np.zeros(shape, np.uint8)
    cv2.fillConvexPoly(m, np.round(pts).astype(np.int32), 1)
    return m.astype(bool)


def card_rect_mask(shape: tuple[int, int], h_card: np.ndarray, rect: card.Rect) -> np.ndarray:
    pts = cv2.perspectiveTransform(rect.corners()[None].astype(np.float64), h_card)[0]
    return polygon_mask(shape, pts)


def markers_mask(shape: tuple[int, int], markers: dict[int, np.ndarray]) -> np.ndarray:
    m = np.zeros(shape, bool)
    for c in markers.values():
        m |= polygon_mask(shape, c)
    return m


def blur_sigma(bgr: np.ndarray, mask: np.ndarray, denoise_sigma: float) -> float:
    """Estimated Gaussian edge-spread sigma (px) inside `mask`, worst of x / y.

    For a step edge of contrast C blurred by sigma s, the peak gradient is
    C / (s·√(2π)). Using the ratio makes the metric independent of contrast and
    exposure; the light denoise keeps noise out of the gradient peak and its
    sigma is subtracted in quadrature. x and y are measured separately because
    motion blur is directional.
    """
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY).astype(np.float32)
    g = cv2.GaussianBlur(gray, (0, 0), denoise_sigma)
    vals = gray[mask]
    contrast = np.percentile(vals, 98) - np.percentile(vals, 2)
    worst = 0.0
    for dx, dy in ((1, 0), (0, 1)):
        peak = np.percentile(np.abs(cv2.Sobel(g, cv2.CV_32F, dx, dy, ksize=3, scale=1 / 8)[mask]), 99)
        if contrast <= 0 or peak <= 0:
            return float("inf")
        total = contrast / (peak * np.sqrt(2 * np.pi))
        worst = max(worst, float(np.sqrt(max(total ** 2 - denoise_sigma ** 2, 0.0))))
    return worst


def saturation_fraction(lin_rgb: np.ndarray, mask: np.ndarray, level: float) -> float:
    """Fraction of masked pixels with any channel ≥ level."""
    if not mask.any():
        return 0.0
    return float((lin_rgb[mask].max(axis=1) >= level).mean())
