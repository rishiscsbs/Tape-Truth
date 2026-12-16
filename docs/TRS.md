# Tape-Truth — Technical Requirements Specification (TRS)

**Version:** 1.0 · How to build what `SRS.md` specifies.

---

## 1. Architecture

```
[PWA: React + Vite + TS]
  camera (getUserMedia, torch) ── live ArUco (opencv.js, worker)
  capture pair ──► IndexedDB (offline queue)
        │ HTTPS multipart
        ▼
[API: FastAPI (Python 3.11)]
  /analyze ─► analysis/ (OpenCV, NumPy)
  /records ─► SQLite (SQLModel)  + image store (./storage)
  /verify/{id} ─► public HTML page + QR
  signing (cryptography Ed25519) · PDF (reportlab)
```

## 2. Stack

| Layer | Choice |
|---|---|
| Frontend | React 18, Vite, TypeScript, Tailwind, `vite-plugin-pwa`, `idb`, `opencv.js` (marker detection in Web Worker), Leaflet (records map), Recharts (fleet) |
| Backend | FastAPI, Uvicorn, OpenCV-contrib-python (`cv2.aruco`), NumPy, SciPy, SQLModel + SQLite, `cryptography`, `qrcode`, `reportlab`, `pydantic-settings` |
| Tests | pytest, scikit-learn (AUC in eval script), Playwright (one e2e) |
| Dev | Docker Compose (api + web), `.env` for secrets |

## 3. Reference card spec (`card/`)

- A5 card (210 × 148 mm), matte stock. *(Changed from A6 / 20 mm markers in build step 2: at the 2 m capture distance 20 mm markers are ~16 px in a 2000 px frame and were detected in only 6–14 of 48 synthetic frames; A5 / 40 mm reached 45/48.)*
- 4 ArUco markers, dictionary `DICT_4X4_50`, ids 0–3, 40 mm each, at corners, 8 mm quiet zone. Known positions in mm (`api/config.py`, `api/analysis/card.py`) → used for homography, scale (px/mm) and pose.
- Patch **W**: 30 × 30 mm matte white (diffuse reference).
- Patch **R**: 30 × 30 mm cut from **new certified retro-reflective tape** (retro reference, RI = 1.0 by definition).
- Generate printable PDF with `scripts/make_card.py`.

## 4. Algorithms (`api/analysis/`)

### 4.1 Pre-processing
1. Decode both images, downscale to ≤ 2000 px long side, convert to linear-ish luminance: `Y = 0.2126R + 0.7152G + 0.0722B` after sRGB → linear conversion.
2. Detect ArUco in both frames. Require all 4 markers.
3. Homography H from Frame A → Frame F using marker corners; warp A. Reject if mean reprojection error > 3 px.
4. Blur check: variance of Laplacian on card area > threshold.
5. Saturation check: < 2% pixels ≥ 0.98 in W and R.

### 4.2 Pose and distance
- `cv2.solvePnP` with marker corners and approximate intrinsics (focal ≈ 0.8 × image width if unknown, or from device profile).
- Output distance (m) and tilt (deg). Reject if outside profile range.

### 4.3 Retro-gain map
Let `Y_f`, `Y_a` be flash and ambient luminance. Flash-only contribution: `D = max(Y_f − Y_a, 0)`.
Normalise by the white patch: `G(x) = D(x) / median(D[W])`.
Reference gain: `G_R = median(G[R])`.
Retro index map: `RI(x) = G(x) / G_R`.

Why it works: ambient light cancels in `D`; exposure/ISO scale cancels because everything is divided by values from the same frame.

### 4.4 Tape segmentation and scores
1. Candidate mask = `G > T_seg` (config, start 3.0) **OR** colour mask (red/white/yellow HSV in Frame A) with elongated shape.
2. Exclude card area, morphological open/close, keep components with aspect ratio > 3 and area > min.
3. `RI_tape = median(RI[mask_retro])`, `RI_p10 = 10th percentile`.
4. **Counterfeit flag** if colour/shape mask finds tape-like strips whose `RI < T_fake` (start 0.10), or if a strip shows a single specular hotspot (max/median G > 8 with small hotspot area).
*Build-step-3 notes:* the colour mask is computed on the flash-only image white-balanced by W (not Frame A), so it works at night when Frame A is black. Collinear pieces are grouped into one strip (so gaps don't split it) before the aspect test. RI is reported against the white reference (`ri_tape_abs`, used for visibility) and colour-normalised (`ri_tape`, used for the verdict) with `COLOR_RI_FACTOR` (white 1.0, yellow 0.68, red 0.24 from class C minimum R_A); new red tape would otherwise read RI ≈ 0.25 and fail. Strips with > 2 % clipped pixels → RETAKE.

5. **Coverage:** skeletonise retro mask along strip direction, length via px/mm scale; gaps = runs along strip axis where RI < T_fail longer than 50 mm.

### 4.5 Visibility distance (indicative)
Model: tape returns luminance `L = R_A · E`, headlamp illuminance `E = I / d²`.
Estimate `R_A ≈ RI_tape · R_A_ref` (R_A_ref from the reference tape datasheet, config).
Visible when `L ≥ L_min` → `Dv = sqrt(R_A · I / L_min)`, capped to 300 m.
Config defaults (tunable, documented as assumptions): `I` = low-beam intensity toward target, `L_min` = detection luminance threshold. Always show "indicative" in UI.

### 4.6 Observation-angle matching
Target distance per device: `d = gap_mm / 1000 / tan(0.33°)`. Example: 10 mm gap → ≈ 1.74 m; 15 mm → ≈ 2.60 m. Stored in device profile; default 2.0 m.

### 4.7 Verdict
```
if quality fails        -> RETAKE
elif counterfeit        -> FAIL (reason: possible non-retro-reflective tape)
elif RI_tape >= T_pass  -> PASS      (start T_pass = 0.50)
elif RI_tape >= T_fail  -> MARGINAL  (start T_fail = 0.25)
else                    -> FAIL
also FAIL if coverage gaps exceed config limit
```
The RI test uses the **worst strip's** median RI, so one good strip cannot hide a bad one (identical to the rule above for a single strip).
Thresholds are placeholders → **set from data** with `scripts/evaluate.py` (choose thresholds that maximise Youden's J on labelled set).

### 4.8 Confidence
Start HIGH; drop one level each for: distance near range edge, tilt > 10°, RI spread (p90/p10) > 3, HSRP reference. Minimum LOW.

### 4.9 HSRP mode (stretch)
Detect plate rectangle (contour + aspect ≈ 4.5:1 or 2:1), use plate background (white area) as R with config `HSRP_RI_REF`. No W patch → use plate's no-flash brightness for normalisation. Confidence max MEDIUM.

### 4.10 Degradation forecast (stretch)
For a plate with ≥ 3 records: fit `RI(t) = RI0 · exp(−k t)` (scipy `curve_fit`); predict t where RI = T_fail.

## 5. API

| Method | Path | Body / Params | Returns |
|---|---|---|---|
| POST | `/api/analyze` | multipart: `frame_a`, `frame_f`, `plate`, `zone`, `device_profile_id`, `lat`, `lon`, `captured_at` | `AnalysisResult` + `record_id` |
| GET | `/api/records` | `plate`, `verdict`, `from`, `to` | list |
| GET | `/api/records/{id}` | — | record + image URLs + debug overlays |
| GET | `/api/records/{id}/pdf` | — | PDF |
| GET | `/verify/{id}` | — | public HTML (verdict, plate, date, signature status) |
| GET/POST | `/api/devices` | profile fields | device profiles |
| GET | `/api/fleet/{plate}` | — | history + forecast |
| GET | `/api/health` | — | ok |

Auth: `Authorization: Bearer <INSPECTOR_TOKEN>` on all `/api/*` except health. `/verify` is public.

`AnalysisResult`:
```json
{
  "verdict": "FAIL",
  "confidence": "HIGH",
  "reasons": ["RI 0.22 below 0.25", "possible counterfeit"],
  "ri_tape": 0.22, "ri_p10": 0.08,
  "counterfeit": true,
  "visibility_m": 35,
  "coverage": {"length_m": 1.6, "gaps": [{"start_m": 0.4, "len_m": 0.12}]},
  "pose": {"distance_m": 1.9, "tilt_deg": 4.2},
  "overlays": {"mask_url": "...", "ri_heatmap_url": "..."}
}
```

## 6. Data model (SQLModel)

- `DeviceProfile(id, model, flash_gap_mm, target_distance_m, gain_correction, created_at)`
- `Record(id uuid, plate, zone, captured_at, received_at, lat, lon, device_profile_id, img_a_path, img_f_path, img_a_sha256, img_f_sha256, result_json, verdict, confidence, app_version, prev_hash, record_hash, signature)`
- `record_hash = sha256(canonical_json(record fields without hash/signature) + prev_hash)`; `signature = Ed25519(record_hash)`.

## 7. Config (`api/config.py`, env-overridable)

`T_SEG=3.0, T_FAKE=0.10, T_FAIL=0.25, T_PASS=0.50, MAX_GAP_MM=50, MAX_TILT_DEG=15, DIST_TOL_M=0.3, R_A_REF, HEADLAMP_I, L_MIN, HSRP_RI_REF, SIGNING_KEY_B64, INSPECTOR_TOKEN`.

## 8. Repository layout

```
tape-truth/
  CLAUDE.md  PRD.md  SRS.md  TRS.md
  docker-compose.yml  .env.example
  api/
    main.py  config.py  db.py  models.py  signing.py  pdf.py
    routers/ analyze.py records.py verify.py devices.py fleet.py
    analysis/ preprocess.py pose.py retro.py segment.py coverage.py
              visibility.py verdict.py hsrp.py forecast.py pipeline.py
    tests/  (fixtures/ with synthetic image pairs)
  web/
    src/ pages/ Capture.tsx Result.tsx Records.tsx Fleet.tsx Settings.tsx
         camera/ useCamera.ts torch.ts arucoWorker.ts
         offline/ queue.ts
         i18n/ en.json ta.json hi.json
  scripts/ make_card.py  make_synthetic.py  evaluate.py
  data/ raw/  labels.csv
  card/ card.pdf
```

## 9. Frontend notes

- Torch: `track.applyConstraints({ advanced: [{ torch: true }] })`; check `track.getCapabilities().torch`. Wait ~150 ms after toggling before grabbing frame via `ImageCapture.grabFrame()` or canvas draw.
- Capture order: A (off) → F (on) → torch off.
- Live guide: worker runs opencv.js ArUco on ~1280 px frames (640 px makes 40 mm markers only ~10 px at 2 m), posts distance/tilt.
- Result screen: big verdict colour, visibility number, reasons, heatmap toggle, "Save" and QR.

## 10. Testing

- **Synthetic fixtures** (`make_synthetic.py`): render card + strips with known RI, add ambient light, noise, exposure change → assert RI recovered within ±10%.
- Unit tests: homography alignment, saturation/blur rejection, verdict logic, signature tamper detection.
- `evaluate.py`: reads `data/labels.csv`, runs pipeline, prints per-class RI box stats, AUC (good vs bad), CV across phones, suggested thresholds.
- e2e: Playwright uploads a fixture pair via manual mode, expects verdict card.

## 11. Build order (for Claude Code)

1. Scaffold repo, Docker Compose, config, health endpoint.
2. `make_card.py` + `make_synthetic.py`.
3. Analysis pipeline §4.1–4.4, 4.7 with unit tests on synthetic data.
4. `/api/analyze` + Record storage + signing + verify page.
5. PWA: manual two-photo upload → result screen (works on any phone).
6. Live camera, torch auto-pair, ArUco guide.
7. Visibility, coverage, confidence, PDF.
8. Offline queue, device profiles.
9. `evaluate.py` on real photos → tune thresholds.
10. Stretch: HSRP, fleet forecast, night-view, two-angle.
