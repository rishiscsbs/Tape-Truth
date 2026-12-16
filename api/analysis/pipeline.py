"""End-to-end analysis of a flash / no-flash pair (TRS §4.1–4.4, 4.7)."""
from dataclasses import dataclass, field

import numpy as np

from analysis import card
from analysis import preprocess as pp
from analysis.confidence import confidence
from analysis.coverage import Coverage, measure_coverage
from analysis.pose import Pose, estimate_pose, pose_reasons
from analysis.retro import retro_maps
from analysis.segment import Strip, segment
from analysis.types import Reason
from analysis.verdict import RETAKE, decide
from analysis.visibility import visibility_m
from config import Settings, settings


@dataclass
class Debug:
    ri_map: np.ndarray  # RI per pixel (frame F geometry, downscaled)
    tape_mask: np.ndarray
    candidate_mask: np.ndarray
    h_card: np.ndarray  # card mm → frame F px


@dataclass
class AnalysisResult:
    verdict: str
    reasons: list[Reason]
    ri_tape: float | None = None  # median RI over all tape pixels (colour-normalised if enabled)
    ri_p10: float | None = None
    ri_tape_abs: float | None = None  # vs the white reference, for visibility
    counterfeit: bool = False
    confidence: str | None = None  # None for RETAKE
    visibility_m: float | None = None  # indicative
    coverage: Coverage | None = None
    tape_colour: str | None = None
    pose: Pose | None = None
    strips: list[Strip] = field(default_factory=list)
    quality: dict = field(default_factory=dict)
    debug: Debug | None = field(default=None, repr=False)


def _retake(reasons: list[Reason], **kw) -> AnalysisResult:
    return AnalysisResult(verdict=RETAKE, reasons=reasons, **kw)


def analyze(frame_a: np.ndarray, frame_f: np.ndarray, *, focal_px: float | None = None,
            target_distance_m: float | None = None, gain_correction: float = 1.0,
            cfg: Settings = settings) -> AnalysisResult:
    """frame_a / frame_f: BGR uint8 (flash off / on). focal_px refers to the input resolution.

    gain_correction: per-device RI multiplier (FR-23)."""
    if frame_a.shape != frame_f.shape:
        return _retake([Reason("size_mismatch", "The two photos have different sizes")])
    frame_a, scale = pp.downscale(frame_a, cfg.MAX_LONG_SIDE_PX)
    frame_f, _ = pp.downscale(frame_f, cfg.MAX_LONG_SIDE_PX)
    shape = frame_f.shape[:2]
    q: dict = {"scale": scale}

    # Markers and alignment (FR-8, FR-9)
    mk_f = pp.detect_markers(frame_f)
    if not pp.has_all_markers(mk_f):
        return _retake([Reason("card_not_found", "Reference card not found; keep the whole card in view and hold steady",
                               {"found": sorted(mk_f)})], quality=q)
    h_card, card_err = pp.card_homography(mk_f)
    q["card_reproj_err_px"] = card_err
    if card_err > cfg.MAX_REPROJ_ERR_PX:  # a mis-decoded marker id breaks card geometry
        return _retake([Reason("card_not_found", "Reference card not found; keep the whole card in view and hold steady",
                               {"found": sorted(mk_f), "err_px": round(card_err, 2)})], quality=q)
    lin_a, lin_f = pp.srgb_to_linear(frame_a), pp.srgb_to_linear(frame_f)
    q["ambient_p99"] = float(np.percentile(pp.luminance(lin_a), 99))
    ambient_dark = q["ambient_p99"] < cfg.AMBIENT_DARK_LEVEL
    q["ambient_dark"] = ambient_dark
    mk_a = pp.detect_markers(frame_a)
    if pp.has_all_markers(mk_a):
        h_af, err = pp.frame_homography(mk_a, mk_f)
        q["reproj_err_px"] = err
        if err > cfg.MAX_REPROJ_ERR_PX:
            return _retake([Reason("misaligned", "Photos are misaligned; hold steady",
                                   {"err_px": round(err, 2)})], quality=q)
        lin_a = pp.warp(lin_a, h_af, shape)
    elif not ambient_dark:
        return _retake([Reason("card_not_found_ambient", "Reference card not found in no-flash photo",
                               {"found": sorted(mk_a)})], quality=q)
    # else: true night — ambient ≈ 0, frames < 300 ms apart, identity alignment is enough

    reasons: list[Reason] = []

    # Pose (TRS §4.2)
    focal = focal_px * scale if focal_px else cfg.FOCAL_FRACTION_OF_WIDTH * max(shape)
    pose = estimate_pose(mk_f, (shape[1], shape[0]), focal)
    target = target_distance_m or cfg.DEFAULT_TARGET_DISTANCE_M
    reasons += pose_reasons(pose, target, cfg.DIST_TOL_M, cfg.MAX_TILT_DEG)

    # Blur (on markers, both frames unless A is dark)
    blur = {"f": pp.blur_sigma(frame_f, pp.markers_mask(shape, mk_f), cfg.BLUR_DENOISE_SIGMA_PX)}
    if pp.has_all_markers(mk_a):
        blur["a"] = pp.blur_sigma(frame_a, pp.markers_mask(shape, mk_a), cfg.BLUR_DENOISE_SIGMA_PX)
    q["blur_sigma_px"] = blur
    if max(blur.values()) > cfg.MAX_BLUR_SIGMA_PX:
        reasons.append(Reason("blurred", "Photo is blurred; hold steady",
                              {"sigma_px": round(max(blur.values()), 2), "max_px": cfg.MAX_BLUR_SIGMA_PX}))

    # Card regions and saturation
    ppm = pp.px_per_mm(h_card)
    q["px_per_mm"] = ppm
    w_mask = pp.card_rect_mask(shape, h_card, card.sample_rect(card.w_patch()))
    r_mask = pp.card_rect_mask(shape, h_card, card.sample_rect(card.r_patch()))
    for name, m in (("W", w_mask), ("R", r_mask)):
        frac = pp.saturation_fraction(lin_f, m, cfg.SAT_LEVEL)
        q[f"sat_{name}"] = frac
        if frac > cfg.MAX_SAT_FRACTION:
            reasons.append(Reason("card_saturated", f"Card patch {name} is over-exposed; move back or reduce light",
                                  {"patch": name, "fraction": round(frac, 3)}))

    # Retro-gain (TRS §4.3)
    maps = retro_maps(lin_a, lin_f, w_mask, r_mask)
    maps.ri *= gain_correction
    q["d_w"], q["g_r"] = maps.d_w, maps.g_r
    if maps.d_w < cfg.MIN_FLASH_SIGNAL:
        reasons.append(Reason("no_flash", "Flash not detected in the second photo", {"d_w": round(maps.d_w, 4)}))
    elif maps.g_r < cfg.MIN_REF_GAIN:
        reasons.append(Reason("bad_reference", "Reference patch R is not reflecting; check the card",
                              {"g_r": round(maps.g_r, 2)}))
    if reasons:
        return _retake(reasons, pose=pose, quality=q)

    # Segmentation and scores (TRS §4.4)
    exclude = pp.card_rect_mask(shape, h_card, card.card_rect().inset(-cfg.CARD_EXCLUDE_MM))
    seg = segment(maps, lin_f, exclude, ppm, cfg)
    for i, s in enumerate(seg.strips):
        if s.saturated_frac > cfg.MAX_SAT_FRACTION:
            reasons.append(Reason("tape_saturated", "Tape is over-exposed; move back or reduce light",
                                  {"strip": i, "fraction": round(s.saturated_frac, 3)}))

    tape_mask = np.zeros(shape, bool)
    for s in seg.strips:
        tape_mask |= s.mask
    if reasons:
        return _retake(reasons, pose=pose, quality=q)
    cov = measure_coverage(seg.strips, maps.ri, ppm, cfg)
    v = decide(reasons, seg.strips, cfg, cov.gaps)

    res = AnalysisResult(verdict=v.verdict, reasons=v.reasons, pose=pose, strips=seg.strips, quality=q, coverage=cov,
                         debug=Debug(maps.ri, tape_mask, seg.candidate, h_card))
    spread = None
    if seg.strips:
        # pooled RI over all strips, each normalised by its own colour factor
        abs_vals = np.concatenate([maps.ri[s.core] for s in seg.strips])
        norm_vals = np.concatenate([maps.ri[s.core] * (s.ri / max(s.ri_abs, 1e-6)) for s in seg.strips])
        res.ri_tape = float(np.median(norm_vals))
        res.ri_p10 = float(np.percentile(norm_vals, cfg.RI_PERCENTILE_LOW))
        res.ri_tape_abs = float(np.median(abs_vals))
        res.visibility_m = visibility_m(res.ri_tape_abs, cfg)
        p10, p90 = np.percentile(norm_vals, [10, 90])
        spread = float(p90 / max(p10, 1e-6))
        res.counterfeit = any(s.counterfeit for s in seg.strips)
        res.tape_colour = max(seg.strips, key=lambda s: s.area_mm2).colour
    res.confidence = confidence(pose, target, spread, cfg=cfg)
    return res
