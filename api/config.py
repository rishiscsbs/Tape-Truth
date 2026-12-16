"""All thresholds and constants for Tape-Truth (TRS §7, NFR-8).

Every value is env-overridable (e.g. `T_PASS=0.55`). Values marked
"placeholder" are starting points to be tuned from data with
`scripts/evaluate.py` (TRS §4.7).
"""
from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

API_DIR = Path(__file__).resolve().parent
REPO_DIR = API_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(REPO_DIR / ".env", API_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )

    # --- App ---
    APP_VERSION: str = "0.1.0"
    STORAGE_DIR: Path = REPO_DIR / "storage"
    DATABASE_URL: str = f"sqlite:///{(REPO_DIR / 'storage' / 'tape_truth.db').as_posix()}"
    CORS_ORIGINS: list[str] = ["*"]

    # --- Secrets (NFR-7): env only, never committed ---
    SIGNING_KEY_B64: str = ""  # Ed25519 private key, base64 (FR-18)
    INSPECTOR_TOKEN: str = ""  # Bearer token for /api/* except health

    # --- Records / uploads (FR-7, FR-17..19) ---
    PUBLIC_BASE_URL: str = ""  # e.g. https://tape-truth.example; empty = use request host
    MAX_UPLOAD_MB: float = 20.0  # per image
    MAX_IMAGE_MP: float = 60.0  # decoded size limit
    # Indian plates (TN01AB1234, DL1CAB1234) and BH series (22BH1234AA), after
    # upper-casing and removing spaces / hyphens.
    PLATE_REGEX: str = r"^(?:[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}|\d{2}BH\d{4}[A-Z]{1,2})$"
    OVERLAY_ALPHA: float = 0.5
    HEATMAP_MAX_RI: float = 1.0  # RI shown as the hottest colour

    # --- Pre-processing (TRS §4.1, FR-8) ---
    MAX_LONG_SIDE_PX: int = 2000  # NFR-1 downscale
    MAX_REPROJ_ERR_PX: float = 3.0  # homography A→F alignment tolerance
    SAT_LEVEL: float = 0.98  # linear value (any channel) counted as clipped
    MAX_SAT_FRACTION: float = 0.02  # >2% clipped pixels in W, R or tape → RETAKE
    # Blur = estimated edge-spread sigma (px) on the markers. Contrast- and
    # noise-independent, unlike raw Laplacian variance (see step-2 findings).
    MAX_BLUR_SIGMA_PX: float = 2.0  # placeholder
    BLUR_DENOISE_SIGMA_PX: float = 1.0
    # Frame A darker than this (p99 linear luminance) → true night: markers may be
    # invisible without flash; use identity alignment since ambient ≈ 0.
    AMBIENT_DARK_LEVEL: float = 0.01
    MIN_FLASH_SIGNAL: float = 0.002  # median flash-only linear signal on W
    MIN_REF_GAIN: float = 3.0  # G of patch R; below → R missing / not retro

    # --- Pose / capture (TRS §4.2, §4.6, FR-3..5) ---
    DEFAULT_TARGET_DISTANCE_M: float = 2.0
    DIST_TOL_M: float = 0.3
    MAX_TILT_DEG: float = 15.0
    OBSERVATION_ANGLE_DEG: float = 0.33
    FOCAL_FRACTION_OF_WIDTH: float = 0.8  # approx focal / long image side if unknown
    MAX_PAIR_GAP_MS: int = 300  # Frame A → Frame F
    STABLE_HOLD_S: float = 0.5  # in range this long before auto-capture

    # --- Reference card (TRS §3) ---
    # Card coords: mm, origin top-left, x right, y down. Markers TL,TR,BR,BL = ids 0..3.
    # A5 / 40 mm markers (was A6 / 20 mm): 20 mm markers are ~16 px at 2 m in a
    # 2000 px frame and were detected in only 6-14 of 48 synthetic frames.
    ARUCO_DICT: str = "DICT_4X4_50"
    MARKER_IDS: tuple[int, int, int, int] = (0, 1, 2, 3)
    CARD_W_MM: float = 210.0
    CARD_H_MM: float = 148.0
    CARD_MARGIN_MM: float = 8.0  # white quiet zone around markers
    MARKER_MM: float = 40.0
    PATCH_MM: float = 30.0
    W_PATCH_XY_MM: tuple[float, float] = (62.0, 59.0)  # matte white patch top-left
    R_PATCH_XY_MM: tuple[float, float] = (118.0, 59.0)  # reference tape patch top-left
    PATCH_INSET_MM: float = 4.0  # sample only the inner part of W/R (avoids edges)

    # ArUco detector tuning for small, distant markers (FR-2, FR-8)
    ARUCO_MIN_PERIMETER_RATE: float = 0.01
    ARUCO_THRESH_WIN_MIN: int = 3
    ARUCO_THRESH_WIN_MAX: int = 33
    ARUCO_THRESH_WIN_STEP: int = 4
    ARUCO_MIN_DIST_TO_BORDER: int = 1
    # Motion-blur tolerance: 3 px blur went from 15/24 to 24/24 markers decoded.
    # False ids are caught by the card-homography consistency check (MAX_REPROJ_ERR_PX).
    ARUCO_ERROR_CORRECTION: float = 1.0
    ARUCO_IGNORED_MARGIN_PER_CELL: float = 0.25

    # --- Segmentation / scores (TRS §4.4, FR-10..13) ---
    T_SEG: float = 3.0  # retro-gain threshold for tape mask
    T_FAKE: float = 0.10  # RI below this on tape-like strip → counterfeit
    MIN_STRIP_ASPECT: float = 3.0
    MIN_STRIP_AREA_MM2: float = 2000.0  # placeholder
    MIN_COMPONENT_MM2: float = 100.0  # drop specks before grouping
    HOTSPOT_RATIO: float = 8.0  # max/median G for specular hotspot
    MAX_HOTSPOT_AREA_FRAC: float = 0.05  # "small hotspot area"; placeholder
    RI_PERCENTILE_LOW: float = 10.0
    CARD_EXCLUDE_MM: float = 10.0  # grow card polygon before excluding it
    MORPH_OPEN_MM: float = 3.0
    MORPH_CLOSE_MM: float = 5.0
    SCORE_INSET_MM: float = 6.0  # score only the strip interior; its blurred rim is not tape
    COLOR_SMOOTH_MM: float = 2.0  # smoothing of flash-only colour image
    # Colour mask (TRS §4.4 step 1). Computed on the flash-only image white-balanced
    # by W, so it works at night when Frame A is black. G = brightness vs W.
    CAND_MIN_G: float = 0.35  # white / yellow candidates
    CAND_MIN_G_RED: float = 0.12
    RED_MIN_CHROMA: float = 0.6  # r / (r+g+b)
    YELLOW_MAX_BLUE_CHROMA: float = 0.15
    NEUTRAL_MAX_SPREAD: float = 0.15  # max-min chroma for "white"
    # Grouping of pieces of one strip (e.g. split by gaps)
    MERGE_ANGLE_DEG: float = 15.0
    MERGE_GAP_MM: float = 400.0  # wider holes count as separate strips, not as gaps
    # Colour-normalised RI: tape colour's expected fraction of white (AIS 090 /
    # ECE 104 class C minimum R_A: white 250, yellow 170, red 60). RI 1.0 then
    # means "as good as new tape of that colour". Verdict uses normalised RI;
    # visibility uses absolute RI.
    COLOR_NORMALISE_RI: bool = True
    COLOR_RI_FACTOR: dict[str, float] = {"white": 1.0, "yellow": 0.68, "red": 0.24}

    # --- Coverage (FR-13) ---
    MAX_GAP_MM: float = 50.0
    COVERAGE_BAND_FRAC: float = 0.5  # central part of the strip width sampled for gaps

    # --- Verdict (TRS §4.7, FR-15) — placeholders, set from data ---
    T_FAIL: float = 0.25
    T_PASS: float = 0.50

    # --- Confidence (TRS §4.8, FR-16) ---
    CONF_TILT_DEG: float = 10.0
    CONF_RI_SPREAD: float = 3.0  # p90/p10
    CONF_DIST_EDGE_FRAC: float = 0.8  # |d - target| > this * DIST_TOL_M → "near edge"

    # --- Visibility (TRS §4.5, FR-14) — indicative assumptions ---
    # Defaults chosen so RI=0.22 → ~37 m (PRD §7 example); RI=1.0 → ~79 m.
    R_A_REF: float = 250.0  # cd·lx⁻¹·m⁻², reference tape datasheet
    HEADLAMP_I: float = 500.0  # cd, low-beam intensity toward target
    L_MIN: float = 20.0  # cd/m², detection luminance threshold
    DV_CAP_M: float = 300.0

    # --- HSRP mode (TRS §4.9, FR-25) ---
    HSRP_RI_REF: float = 0.3  # plate film relative to reference tape; placeholder
    HSRP_ASPECTS: tuple[float, float] = (4.5, 2.0)

    # --- Fleet forecast (TRS §4.10, FR-26) ---
    FORECAST_MIN_SCANS: int = 3


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
