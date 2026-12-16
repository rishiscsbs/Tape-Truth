# Tape-Truth — Software Requirements Specification (SRS)

**Version:** 1.0 · Read with `PRD.md` (why/what) and `TRS.md` (how).

---

## 1. Scope

Tape-Truth is a mobile-first web app (PWA) + Python backend that measures the retro-reflective performance of vehicle tape from two phone photos (flash off / flash on) of the tape next to a reference card, and stores a tamper-evident inspection record.

## 2. Definitions

| Term | Meaning |
|---|---|
| Reference card | Printed card with 4 ArUco markers, a matte white patch (W) and a reference retro-reflective patch (R) cut from new certified tape |
| Frame A / Frame F | Ambient frame (flash off) / flash frame (flash on), captured < 300 ms apart |
| Retro gain (G) | How much a region brightens under flash relative to the white patch |
| Retro index (RI) | Tape retro gain ÷ reference patch retro gain (1.0 = as good as new tape) |
| Visibility distance (Dv) | Indicative distance at which tape is visible under low-beam headlamps |
| HSRP | High Security Registration Plate (retro-reflective film) |

## 3. Actors

Inspector, Fleet owner, Auditor (public verify page), Admin.

## 4. Functional requirements

### 4.1 Capture
- **FR-1** The app shall open the rear camera and show a live preview.
- **FR-2** The app shall detect the 4 card ArUco markers in the live preview at ≥ 5 fps.
- **FR-3** The app shall estimate camera-to-card distance and tilt from the markers and show a guide (too close / too far / tilt / OK).
- **FR-4** Target distance shall come from the device profile (default 2.0 m ± 0.3 m); tilt limit ±15°.
- **FR-5** When in range for 0.5 s, the app shall auto-capture Frame A (torch off) then Frame F (torch on) within 300 ms. Manual capture button as fallback.
- **FR-6** If torch control is unsupported, the app shall ask the user to take two photos manually (flash off, then flash on) via file input.
- **FR-7** The inspector shall enter the plate number (format-validated) and optionally select vehicle type and tape zone (rear / side / front).

### 4.2 Analysis (backend)
- **FR-8** The system shall reject the pair (RETAKE) if: markers not found in both frames, frames misaligned beyond tolerance after homography, card saturated (> 2% clipped pixels in W or R), or motion blur above threshold. Reason must be returned.
- **FR-9** The system shall align Frame A to Frame F using the marker homography.
- **FR-10** The system shall compute a per-pixel retro-gain map and segment tape regions (method in TRS §4).
- **FR-11** The system shall compute RI for the tape (median over the mask, plus 10th percentile for worst patch).
- **FR-12** The system shall compute a counterfeit flag when the region looks like tape by colour/shape but has retro gain below the fake threshold, or shows specular hotspot pattern.
- **FR-13** The system shall compute coverage: total reflective length (m, via marker scale), number and length of gaps > 5 cm.
- **FR-14** The system shall compute Dv (indicative) from RI (TRS §4.5).
- **FR-15** The system shall return verdict PASS / MARGINAL / FAIL / RETAKE using configurable thresholds and a list of reasons.
- **FR-16** The system shall return a confidence level (HIGH / MEDIUM / LOW) based on capture quality and reference type (card = up to HIGH, HSRP = max MEDIUM).

### 4.3 Records
- **FR-17** Each completed scan shall be stored with: id, plate, timestamp, GPS (if allowed), device profile, both image hashes, images, scores, verdict, reasons, app version.
- **FR-18** Each record shall be signed (Ed25519) and hash-chained to the previous record.
- **FR-19** Each record shall have a public verify URL and QR code showing verdict, plate, date and signature status (no inspector personal data).
- **FR-20** The system shall generate a one-page PDF report per record.
- **FR-21** The app shall list and filter records by plate, date, verdict.

### 4.4 Offline
- **FR-22** If offline, the app shall store captures in IndexedDB and sync them when online, keeping the original capture time.

### 4.5 Calibration
- **FR-23** Admin shall create device profiles: model name, flash-to-lens gap (mm), target distance, gain correction factor.
- **FR-24** A calibration mode shall capture the card alone 5 times and store the mean/variation of the reference RI.

### 4.6 Stretch
- **FR-25 (HSRP mode)** If no card is present, use the detected number plate as reference R; confidence capped at MEDIUM.
- **FR-26 (Fleet)** For a plate with ≥ 3 scans, fit a decay curve to RI over time and predict the date RI crosses the FAIL threshold.
- **FR-27 (Night view)** Render a simulated night image at 50/100/150 m.
- **FR-28 (Two-angle)** Optional second capture at ~30° entrance angle; compare RI drop to detect fakes.

## 5. Non-functional requirements

| ID | Requirement |
|---|---|
| NFR-1 | Capture → verdict ≤ 10 s on 4G for 12 MP images (images downscaled to ≤ 2000 px long side before upload) |
| NFR-2 | Works on Android Chrome ≥ 110 (primary); iOS Safari via manual two-photo fallback |
| NFR-3 | Repeatability: CV of RI ≤ 15% across 3 phones on the same tape |
| NFR-4 | All analysis deterministic for the same input (seeded, no randomness) |
| NFR-5 | UI usable with one hand, large buttons, readable in sunlight; English + Tamil + Hindi strings (i18n-ready) |
| NFR-6 | Privacy: images stored server-side only; verify page shows no inspector identity; GPS optional |
| NFR-7 | Security: signing key in env var, never in repo; API protected with inspector token |
| NFR-8 | All thresholds in one config file, not hard-coded |
| NFR-9 | Unit test coverage ≥ 70% for the analysis module |

## 6. Data requirements

- **Dataset for thresholds:** ≥ 20 samples each of: new tape, 1–3 year old tape, faded/dirty tape, fake (non-retro) tape, white paint/sticker. Each captured on ≥ 2 phones at 2 distances.
- Labels stored in `data/labels.csv`: `file_a, file_f, phone, distance_m, class`.

## 7. Acceptance criteria (demo)

1. A new tape sample returns PASS with HIGH confidence.
2. A fake/printed tape returns FAIL with counterfeit flag.
3. A blurred or out-of-range capture returns RETAKE with a clear reason.
4. The verify page shows "Signature valid" for a real record and "Tampered" after the DB row is edited.
5. The evaluation script prints AUC, per-class RI distribution and phone-to-phone CV.
