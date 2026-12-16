"""Synthetic flash / no-flash image pairs with known retro index (TRS §10).

Physics model (linear light, per RGB channel):
    Frame A = k_a · E_amb · albedo
    Frame F = k_f · (E_amb · albedo + E_flash · beam · flash_response) [+ specular hotspot]
The scene is a flat truck rear (mm coordinates) holding the reference card and
tape strips, projected through a pinhole camera. Ground-truth RI of a strip is
Y(flash_response_strip) / Y(flash_response_R), i.e. exactly the quantity
TRS §4.3 estimates. Frames are then blurred, given sensor noise and encoded to
8-bit sRGB. Everything is seeded (NFR-4).

Library use (tests):  make_pair(PRESETS["new_tape_night"])
CLI:                  python scripts/make_synthetic.py [--cases a,b] [--out DIR] [--jpeg 92]
"""
import argparse
import json
import sys
from dataclasses import asdict, dataclass, field, replace
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO / "api"))

import cv2  # noqa: E402
import numpy as np  # noqa: E402

from analysis import card  # noqa: E402
from config import settings  # noqa: E402

# --- Scene constants (synthetic world, not analysis thresholds) ---
LUMA = np.array([0.2126, 0.7152, 0.0722])
G_REF = 20.0  # flash gain of reference tape relative to white paper
W_FLASH_LIN = 0.025  # flash-only linear signal on W at exposure 1
SHOT_NOISE = 4e-4  # variance per unit linear signal
READ_NOISE = 2e-3  # std, linear
HOTSPOT_PEAK = 3.0  # linear, clips → specular glare
HOTSPOT_SIGMA_PX = 4.0

CHROMA = {
    "white": np.array([1.0, 1.0, 1.0]),
    "red": np.array([1.0, 0.06, 0.06]),
    "yellow": np.array([1.0, 0.8, 0.1]),
}
PAPER = np.full(3, 0.85)
INK = np.full(3, 0.04)
REF_TAPE_ALBEDO = np.full(3, 0.65)
BG_ALBEDO = np.array([0.06, 0.08, 0.12])  # dark truck paint
RETRO_ALBEDO = 0.6
DIFFUSE_ALBEDO = 0.8

# Truth label values in the returned `labels` image
L_BG, L_CARD, L_W, L_R, L_GAP = 0, 1, 2, 3, 4
L_STRIP0 = 10  # strip i → 10 + i


@dataclass
class Strip:
    x_mm: float
    y_mm: float
    w_mm: float
    h_mm: float = 50.0
    kind: str = "retro"  # "retro" | "diffuse" (non-retro-reflective fake / paint)
    color: str = "white"
    ri: float = 1.0  # target RI for retro strips (ignored for diffuse)
    gaps: list[tuple[float, float]] = field(default_factory=list)  # (start_mm, len_mm) along x
    hotspot: bool = False  # glossy specular glare under flash


@dataclass
class Case:
    strips: list[Strip] = field(default_factory=lambda: [Strip(230, 180, 630)])
    scene_mm: tuple[float, float] = (900.0, 420.0)
    card_xy_mm: tuple[float, float] = (10.0, 140.0)
    distance_m: float = 2.0  # camera → aim point (scene centre)
    tilt_deg: float = 0.0  # yaw of the plane
    roll_deg: float = 0.0
    image_size: tuple[int, int] = (2000, 1500)
    ambient: float = 0.1  # E_amb: ~0.02 night, 0.1 dusk, 0.35 day
    flash: float = 1.0  # flash strength multiplier
    exposure_a: float = 1.0
    exposure_f: float = 1.0
    shake_deg: float = 0.2  # frame A pose jitter vs frame F
    shake_mm: float = 3.0
    motion_blur_px: float = 0.0
    beam_falloff: float = 0.0  # flash = exp(-falloff · (r / half_width)²)
    noise: float = 1.0
    seed: int = 0


@dataclass
class SyntheticPair:
    frame_a: np.ndarray  # BGR uint8
    frame_f: np.ndarray  # BGR uint8
    labels: np.ndarray  # uint8 truth labels aligned with frame_f
    truth: dict  # JSON-serialisable ground truth


def strip_materials(s: Strip) -> tuple[np.ndarray, np.ndarray, float]:
    """(albedo_rgb, flash_response_rgb, ri_true) for a strip."""
    chroma = CHROMA[s.color]
    if s.kind == "retro":
        albedo = chroma * RETRO_ALBEDO
        f_lum = s.ri * G_REF * PAPER[0]
        flash = chroma * f_lum / float(LUMA @ chroma)
    elif s.kind == "diffuse":
        albedo = flash = chroma * DIFFUSE_ALBEDO
    else:
        raise ValueError(s.kind)
    ri_true = float(LUMA @ flash) / (G_REF * PAPER[0])
    return albedo, flash, ri_true


def build_textures(case: Case, ppm: float):
    """Scene textures at `ppm` px/mm: albedo, flash response (H×W×3), truth labels."""
    def px(v: float) -> int:
        return int(round(v * ppm))

    sw, sh = case.scene_mm
    albedo = np.empty((px(sh), px(sw), 3), np.float32)
    albedo[:] = BG_ALBEDO
    flash = albedo.copy()
    labels = np.full(albedo.shape[:2], L_BG, np.uint8)

    for i, s in enumerate(case.strips):
        a, f, _ = strip_materials(s)
        ys, xs = slice(px(s.y_mm), px(s.y_mm + s.h_mm)), slice(px(s.x_mm), px(s.x_mm + s.w_mm))
        albedo[ys, xs], flash[ys, xs], labels[ys, xs] = a, f, L_STRIP0 + i
        for g0, gl in s.gaps:
            gx = slice(px(s.x_mm + g0), px(s.x_mm + g0 + gl))
            albedo[ys, gx], flash[ys, gx], labels[ys, gx] = BG_ALBEDO, BG_ALBEDO, L_GAP

    cl = card.rasterize_card(ppm)
    cx, cy = px(case.card_xy_mm[0]), px(case.card_xy_mm[1])
    region = (slice(cy, cy + cl.shape[0]), slice(cx, cx + cl.shape[1]))
    card_albedo = np.select(
        [cl[..., None] == card.INK, cl[..., None] == card.PATCH_R], [INK, REF_TAPE_ALBEDO], PAPER
    )
    card_flash = np.select(
        [cl[..., None] == card.INK, cl[..., None] == card.PATCH_R], [INK, PAPER * G_REF], PAPER
    )
    albedo[region], flash[region] = card_albedo, card_flash
    labels[region] = np.select([cl == card.PATCH_W, cl == card.PATCH_R], [L_W, L_R], L_CARD)
    return albedo, flash, labels


def rotation(yaw_deg: float, roll_deg: float, extra: np.ndarray | None = None) -> np.ndarray:
    y, r = np.radians(yaw_deg), np.radians(roll_deg)
    ry = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]])
    rz = np.array([[np.cos(r), -np.sin(r), 0], [np.sin(r), np.cos(r), 0], [0, 0, 1]])
    rot = ry @ rz
    if extra is not None:
        rot = cv2.Rodrigues(extra)[0] @ rot
    return rot


def intrinsics(case: Case) -> np.ndarray:
    w, h = case.image_size
    f = settings.FOCAL_FRACTION_OF_WIDTH * max(w, h)
    return np.array([[f, 0, w / 2], [0, f, h / 2], [0, 0, 1]])


def plane_homography(case: Case, rot: np.ndarray, t: np.ndarray) -> np.ndarray:
    """Scene mm → image px."""
    aim = np.array(case.scene_mm) / 2
    to_m = np.array([[1e-3, 0, -aim[0] * 1e-3], [0, 1e-3, -aim[1] * 1e-3], [0, 0, 1]])
    return intrinsics(case) @ np.column_stack([rot[:, 0], rot[:, 1], t]) @ to_m


def srgb_encode(lin: np.ndarray) -> np.ndarray:
    lin = np.clip(lin, 0.0, 1.0).astype(np.float32)
    s = np.where(lin <= 0.0031308, 12.92 * lin, 1.055 * np.power(lin, np.float32(1 / 2.4)) - 0.055)
    return np.round(s * 255).astype(np.uint8)


def make_pair(case: Case) -> SyntheticPair:
    rng = np.random.default_rng(case.seed)
    w, h = case.image_size
    k = intrinsics(case)
    out_ppm = k[0, 0] / (case.distance_m * 1000)
    tex_ppm = max(2.0, 2.5 * out_ppm)
    albedo, flash, labels = build_textures(case, tex_ppm)
    # Anti-alias: prefilter textures to output resolution before warping
    sigma = 0.5 * tex_ppm / out_ppm
    albedo_s = cv2.GaussianBlur(albedo, (0, 0), sigma)
    flash_s = cv2.GaussianBlur(flash, (0, 0), sigma)
    from_tex = np.diag([1 / tex_ppm, 1 / tex_ppm, 1.0])

    rot_f = rotation(case.tilt_deg, case.roll_deg)
    t_f = np.array([0.0, 0.0, case.distance_m])
    shake = np.radians(case.shake_deg) * rng.standard_normal(3)
    rot_a = rotation(case.tilt_deg, case.roll_deg, shake)
    t_a = t_f + case.shake_mm * 1e-3 * rng.standard_normal(3)
    h_f = plane_homography(case, rot_f, t_f)
    h_a = plane_homography(case, rot_a, t_a)

    def warp(img, hom, interp=cv2.INTER_LINEAR):
        return cv2.warpPerspective(img, hom @ from_tex, (w, h), flags=interp,
                                   borderMode=cv2.BORDER_CONSTANT, borderValue=0)

    e_flash = np.float32(case.flash * W_FLASH_LIN / PAPER[0])
    yy, xx = np.ogrid[0:h, 0:w]
    yy, xx = yy.astype(np.float32), xx.astype(np.float32)
    beam = np.float32(1.0)
    if case.beam_falloff > 0:
        r2 = ((xx - w / 2) ** 2 + (yy - h / 2) ** 2) / (w / 2) ** 2
        beam = np.exp(-case.beam_falloff * r2)[..., None]

    amb, k_a, k_f = np.float32(case.ambient), np.float32(case.exposure_a), np.float32(case.exposure_f)
    lin_a = k_a * amb * warp(albedo_s, h_a)
    lin_f = k_f * (amb * warp(albedo_s, h_f) + e_flash * beam * warp(flash_s, h_f))
    lab = warp(labels, h_f, cv2.INTER_NEAREST)

    strips_truth = []
    for i, s in enumerate(case.strips):
        _, _, ri_true = strip_materials(s)
        corners = np.array([[s.x_mm, s.y_mm], [s.x_mm + s.w_mm, s.y_mm],
                            [s.x_mm + s.w_mm, s.y_mm + s.h_mm], [s.x_mm, s.y_mm + s.h_mm]])
        img_corners = cv2.perspectiveTransform(corners[None].astype(np.float64), h_f)[0]
        if s.hotspot:
            c = img_corners.mean(axis=0)
            g = np.exp(-((xx - c[0]) ** 2 + (yy - c[1]) ** 2) / np.float32(2 * HOTSPOT_SIGMA_PX ** 2))
            lin_f += k_f * np.float32(HOTSPOT_PEAK) * g[..., None]
        strips_truth.append({**asdict(s), "ri_true": ri_true, "corners_img": img_corners.tolist()})

    if case.motion_blur_px > 0:
        n = max(1, int(round(case.motion_blur_px)))
        kern = np.full((1, n), 1.0 / n, np.float32)
        lin_a, lin_f = cv2.filter2D(lin_a, -1, kern), cv2.filter2D(lin_f, -1, kern)

    def finish(lin):
        std = np.float32(case.noise) * np.sqrt(
            np.float32(SHOT_NOISE) * np.clip(lin, 0, None) + np.float32(READ_NOISE ** 2))
        noisy = lin + std * rng.standard_normal(lin.shape, dtype=np.float32)
        return cv2.cvtColor(srgb_encode(noisy), cv2.COLOR_RGB2BGR)

    frame_a, frame_f = finish(lin_a), finish(lin_f)

    offset = np.array(case.card_xy_mm, np.float32)
    markers = {
        str(i): cv2.perspectiveTransform((c + offset)[None].astype(np.float64), h_f)[0].tolist()
        for i, c in card.marker_corners_mm().items()
    }
    card_centre = np.array(case.card_xy_mm) + [settings.CARD_W_MM / 2, settings.CARD_H_MM / 2]
    aim = np.array(case.scene_mm) / 2
    cc = rot_f @ np.array([*(card_centre - aim) * 1e-3, 0.0]) + t_f
    truth = {
        "case": {k_: v for k_, v in asdict(case).items() if k_ != "strips"},
        "strips": strips_truth,
        "ri_ref": 1.0,
        "card_distance_m": float(np.linalg.norm(cc)),
        "tilt_deg": float(np.degrees(np.arccos(abs(rot_f[2, 2])))),
        "px_per_mm": float(out_ppm),
        "focal_px": float(k[0, 0]),
        "H_f": h_f.tolist(),
        "H_a": h_a.tolist(),
        "marker_corners_f": markers,
        "labels": {"bg": L_BG, "card": L_CARD, "W": L_W, "R": L_R, "gap": L_GAP, "strip0": L_STRIP0},
    }
    return SyntheticPair(frame_a, frame_f, lab, truth)


_BASE = Case()
_TAPE = _BASE.strips[0]
PRESETS: dict[str, Case] = {
    "new_tape_night": replace(_BASE, ambient=0.02),
    # Frame A essentially black: markers not detectable without flash
    "dark_night": replace(_BASE, ambient=0.001),
    "new_tape_dusk": _BASE,
    "new_tape_day": replace(_BASE, ambient=0.35),
    "aged_tape": replace(_BASE, strips=[replace(_TAPE, ri=0.6)]),
    "faded_tape": replace(_BASE, strips=[replace(_TAPE, ri=0.35)]),
    "worn_tape": replace(_BASE, strips=[replace(_TAPE, ri=0.15)]),
    # New red tape is ~1/4 as bright as white (AIS 090 R_A minimums), so RI vs a white R ≈ 0.25
    "red_tape": replace(_BASE, strips=[replace(_TAPE, color="red", ri=0.25)]),
    # Bright red tape clips the red channel under flash → luminance under-reads
    "red_tape_clipped": replace(_BASE, strips=[replace(_TAPE, color="red", ri=0.6)]),
    "fake_glossy": replace(_BASE, strips=[replace(_TAPE, kind="diffuse", hotspot=True)]),
    "fake_red_matte": replace(_BASE, strips=[replace(_TAPE, kind="diffuse", color="red")]),
    "white_sticker": replace(_BASE, strips=[Strip(300, 170, 150, 70, kind="diffuse")]),
    "tape_with_gaps": replace(_BASE, strips=[replace(_TAPE, ri=0.9, gaps=[(150, 80), (400, 120)])]),
    "two_strips": replace(_BASE, strips=[replace(_TAPE, ri=0.9), Strip(230, 300, 630, ri=0.3)]),
    "exposure_change": replace(_BASE, exposure_f=1.15),
    "beam_falloff": replace(_BASE, beam_falloff=0.3),
    "tilted_ok": replace(_BASE, tilt_deg=10.0),
    "tilted_bad": replace(_BASE, tilt_deg=25.0),
    "too_close": replace(_BASE, distance_m=1.2),
    "too_far": replace(_BASE, distance_m=3.0),
    "blurred": replace(_BASE, motion_blur_px=9.0),
    "card_saturated": replace(_BASE, flash=2.5),
}


def write_pair(pair: SyntheticPair, out_dir: Path, jpeg_quality: int | None) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    ext, params = (".jpg", [cv2.IMWRITE_JPEG_QUALITY, jpeg_quality]) if jpeg_quality else (".png", [])
    cv2.imwrite(str(out_dir / f"frame_a{ext}"), pair.frame_a, params)
    cv2.imwrite(str(out_dir / f"frame_f{ext}"), pair.frame_f, params)
    cv2.imwrite(str(out_dir / "labels.png"), pair.labels)
    (out_dir / "truth.json").write_text(json.dumps(pair.truth, indent=1))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--cases", default="all", help="comma-separated preset names, or 'all'")
    ap.add_argument("--out", type=Path, default=REPO / "api" / "tests" / "fixtures" / "synthetic")
    ap.add_argument("--jpeg", type=int, default=None, help="write JPEG at this quality instead of PNG")
    args = ap.parse_args()
    names = list(PRESETS) if args.cases == "all" else args.cases.split(",")
    for name in names:
        pair = make_pair(PRESETS[name])
        write_pair(pair, args.out / name, args.jpeg)
        ris = ", ".join(f"{s['ri_true']:.3f}" for s in pair.truth["strips"])
        print(f"{name:16s} d={pair.truth['card_distance_m']:.2f}m tilt={pair.truth['tilt_deg']:.1f} RI_true=[{ris}]")
    print(f"wrote {len(names)} cases to {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
