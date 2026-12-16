# Tape-Truth — Product Requirements Document (PRD)

**Version:** 1.0 · **Status:** Hackathon build · **Owner:** Jayenth Vathsan

> One line: A phone test that measures whether a heavy vehicle's reflective tape will actually be **visible at night**, estimates **from how far**, and flags **fake or faded tape** — turning the rule from "tape present" into "tape visible".

---

## 1. Problem

- Retro-reflective tape is mandatory on heavy vehicles (AIS 090). Its purpose: stop night-time crashes into stationary/slow trucks.
- Collisions with parked vehicles are a major cause of deaths (e.g. Odisha: 2,194 accidents; NHAI flagged 595 unauthorised parking spots). **[Verify and cite sources on the slide.]**
- **Enforcement gap:** inspectors check in daylight, by eye. They can only see whether tape is *there*. Faded, dirty or counterfeit (non-retro-reflective) tape passes in daylight and fails at night.
- There is no cheap, field-usable way to measure tape performance. Lab retroreflectometers are expensive and not available at RTOs, toll plazas or mill gates.

## 2. Analysis of the original concept (v0)

| v0 weakness | Fix in v1 |
|---|---|
| Single flash photo is affected by ambient light and phone exposure | **Flash / no-flash pair**: uses the *change* caused by the flash, so ambient light cancels out |
| "Fixed distance" is hard to enforce in the field | **ArUco markers on the card** measure distance and angle automatically; bad captures are rejected |
| Phone flash geometry differs from a driver's headlamp view | **Observation-angle matching**: capture distance per phone chosen so the flash–lens angle ≈ the standard 0.33° observation angle |
| Output is only a ratio | Output is **"Estimated visible from ~X m"** — a number anyone understands |
| Can't tell fake tape from faded tape | **Retro-gain test**: real retro-reflective tape brightens massively under flash; glossy/printed fakes don't |
| Only checks brightness of one spot | **Coverage check**: measures continuous reflective length and gaps |
| Card can be forgotten/lost | **HSRP fallback**: Indian High Security Registration Plates use retro-reflective film, so the plate can act as a backup reference (lower confidence) |
| Records could be edited | **Tamper-evident records**: signed, hash-chained, with QR verification |
| One-time check only | **Fleet degradation forecast**: repeat scans predict when tape will fail |

## 3. Novelty (what is new)

1. **Retro-gain imaging** — per-pixel ratio of flash vs no-flash brightness, normalised by a reference card. This both *finds* the tape (no ML needed) and *proves* it is retro-reflective.
2. **Observation-angle matching** — uses the phone's flash-to-lens gap to pick a capture distance that mimics a driver's view of the tape.
3. **Night-visibility distance** — converts the measurement into "visible from ~X metres at low beam" (indicative).
4. **Counterfeit flag** — low retro-gain + glare pattern = likely non-retro-reflective fake.
5. **Card-less fallback using HSRP plates** already on every vehicle.
6. **Tamper-evident inspection record** with QR verification for fitness certificates.
7. **Degradation forecasting** for fleet owners ("replace tape in ~4 months").

## 4. Users

| User | Need | Main screen |
|---|---|---|
| RTO fitness inspector | Fast, defensible pass/fail during fitness test | Capture → Verdict → Record |
| Highway patrol / toll staff | 30-second roadside screening at night or day | Quick scan |
| Sugar-mill gate staff | Screen cane trolleys before season | Quick scan, batch list |
| Fleet owner | Check own trucks, plan replacement | Fleet dashboard |
| Supervisor / auditor | Verify records are real | Verify page (QR) |

## 5. Goals and success metrics

| Goal | Metric | Target (demo) |
|---|---|---|
| Separate good vs bad tape | AUC on collected dataset | ≥ 0.90 |
| Repeatable across phones | Coefficient of variation of score, same tape, 3 phones | ≤ 15% |
| Fast | Capture to verdict | ≤ 10 s |
| Catch fakes | Fake tape flagged | ≥ 80% of fake samples |
| Usable | Inspector completes scan without help | 3/3 test users |

## 6. Features and priority

**P0 — MVP (must demo)**
- F1 Guided capture: live ArUco detection, distance/angle gauge, auto flash/no-flash pair.
- F2 Retro-gain analysis: tape mask, retro index vs reference, quality checks.
- F3 Verdict: PASS / MARGINAL / FAIL / RETAKE, with reason.
- F4 Visibility estimate: "visible from ~X m" (labelled indicative).
- F5 Record: plate, time, GPS, images, scores; saved and listed.
- F6 Counterfeit flag.

**P1 — Should have**
- F7 Coverage: continuous reflective length, gaps.
- F8 Tamper-evident record + QR verify page + PDF report.
- F9 Device calibration profile (per phone model).
- F10 Offline capture with later sync.

**P2 — Stretch**
- F11 HSRP card-less mode.
- F12 Fleet dashboard with degradation forecast.
- F13 Night-view simulation image (what a driver sees at 50/100/150 m).
- F14 Two-angle test (0° and ~30°) for stronger fake detection.

## 7. Main user flow (inspector)

1. Enter/scan plate number.
2. Stick reference card on the vehicle rear next to the tape.
3. App shows guide: "Move back 0.4 m" / "Hold straight". Turns green when in range.
4. App auto-captures two frames: flash off, flash on.
5. Verdict in < 10 s: e.g. **FAIL — reflectivity 22% of new tape, visible from ~35 m. Possible counterfeit.**
6. Save → record with QR code.

## 8. Out of scope

- Legal certification to AIS 090 (lab test). Tape-Truth is a **screening tool**.
- Automatic plate recognition (manual entry in MVP).
- Fixed toll-lane camera installation (future).

## 9. Risks

| Risk | Mitigation |
|---|---|
| Browser can't control exposure | All scores are ratios inside the same frame (tape vs card), so exposure cancels |
| Phones differ | Reference retro patch on card + per-device profile + reported spread |
| Dirt on tape | Show as FAIL with hint "clean and retest"; dirty tape also fails at night, so it's a valid fail |
| Thresholds unproven | Set thresholds from collected data; report separation honestly |
| Visibility estimate overclaims | Label "indicative", show assumptions |

## 10. Pitch

"The law says trucks must be visible at night. Tape-Truth tells an inspector, in ten seconds and with a phone, whether a truck **will be seen — and from how far**."
