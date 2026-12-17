# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: RTO fitness inspectors, who need a fast, defensible pass/fail on a heavy vehicle's reflective tape during the fitness test (capture, verdict, record).

Secondary (from the PRD, not the design priority): highway patrol and toll staff doing 30-second roadside checks, sugar-mill gate staff screening cane trolleys, fleet owners planning tape replacement, and supervisors or auditors verifying records through the QR verify page.

## Product Purpose

Tape-Truth is a phone test that measures whether a heavy vehicle's retro-reflective tape will actually be visible at night, estimates from how far, and flags fake or faded tape. It turns the inspection rule from "tape present" into "tape visible". Today inspectors judge tape by eye in daylight, so faded, dirty or counterfeit tape passes the check and then fails at night.

Success means an inspector finishes a scan without help and gets a verdict (PASS, MARGINAL, FAIL or RETAKE, with reasons) within about 10 seconds of capture.

## Positioning

A flash-off/flash-on photo pair measured against a reference card (retro-gain imaging). Ambient light cancels out, real retro-reflective tape proves itself by brightening sharply under flash, and printed or glossy fakes do not. The result is translated into a number anyone understands: "visible from ~X m". No lab retroreflectometer needed.

## Operating Context

- Used outdoors, both at night (roadside, toll plaza, dark surroundings) and in daylight (RTO yard, mill gate, sun on the screen).
- The inspector sticks a reference card next to the tape, stands at a set distance and takes the photo pair in one tap; uploading two photos is the fallback when the phone's flash can't be controlled.
- Scans can be saved offline and synced later.
- Records carry a QR code and a PDF report for fitness paperwork.

## Capabilities and Constraints

- Guided capture with distance and angle checks; bad captures are rejected and the inspector is asked to retake.
- Verdict with reasons, reflectivity as a percentage of new tape, weakest part, reflective length and gaps.
- Counterfeit flag.
- Night view: a simulation of what a driver sees at a chosen distance.
- Records list with search, filters, map and side-by-side compare; fleet history of reflectivity over time.
- Tamper-evident signed records with QR verification.
- Per-phone calibration profiles.
- Installable web app (PWA) used on phones.
- Out of scope: legal AIS 090 certification, automatic plate recognition.

## Brand Commitments

- Name: Tape-Truth.
- Three interface languages: English, Hindi and Tamil, chosen per phone. All interface text goes through translation strings.
- It is a screening tool: results always state they are not an AIS 090 certificate, and every visibility distance is labelled "indicative".

## Evidence on Hand

- The three sample trucks on the home screen ("Good tape", "Faded tape", "Fake tape") are computer-generated photos run through the real analysis. They are not real inspections; make no real-world claims from them.
- Accident statistics in docs/PRD.md are marked "verify and cite sources"; do not use them as facts in the interface until sourced.
- No real field dataset, testimonials or deployment figures exist yet.

## Product Principles

- Visible, not present: every screen answers whether the tape will be seen at night, not whether it exists.
- Defensible: show the reasons behind each verdict so an inspector can stand by it.
- Honest limits: screening, not certification; distances are indicative; demo data is labelled as demo.
- Works where inspectors are: outdoors, day or night, in the inspector's language, with or without a connection.
