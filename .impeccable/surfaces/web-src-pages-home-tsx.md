---
version: 1
slug: "web-src-pages-home-tsx"
primary_target: "web/src/pages/Home.tsx"
related_targets: ["web/src/pages/Scan.tsx","web/src/pages/Result.tsx","web/src/pages/Records.tsx","web/src/pages/Fleet.tsx"]
---

# Surface brief: Tape-Truth web app (Home hero + Scan, Result, Records, Fleet)

Scope: full redesign of web/ (replacement visual world). Home hero is Persuade/Experience; Scan, Result, Records, Fleet, Night, Compare, Settings are Operate.
Audience: RTO fitness inspectors first (see PRODUCT.md), outdoors by day and night.
Job: start a scan in one tap; read a defensible verdict; find and compare records; follow a vehicle's tape over time.
Proof: real verdicts from the API; demo samples labelled as computer-generated; orbiting hero panels are labelled sample readings, distances "indicative".
Constraints: keep every feature, API call and i18n string path; "VISIBLE" stays English as a brand mark; footer row = language switch, Verify a record, screening note (no social links); GPS shows the phone's real location only when location is on in Settings, else "Location off".

## Direction contract

THESIS: Night visibility shown in daylight calm: a black-and-white truck whose tape is the only thing that glows, set against an enormous thin "VISIBLE". Refuses the dark-dashboard default for safety tools.

OWN-WORLD: Dusty-blue painted sky (#9fb6c6 to #c9d6de) with painted clouds, desaturated film grade, grain and vignette over everything. Ink #1c1c1c, cream #f4f1ec cards, one burnt-orange #e0603a action. Verdicts in sage, ochre, brick. Thin high-contrast serif display, Inter body, small tracked mono labels for data and coordinates. Rectangular CTA, hairlines, star marks, rotating circular text badge.

STORY: The inspector sees what Tape-Truth proves (tape visible at night, from how far), trusts it is a screening tool, taps START A SCAN, and later reads verdicts and records on the same sky in plain content-first layouts.

FIRST VIEWPORT: Truck centred at about 60% viewport height, overlapping the middle letters of a full-width serif VISIBLE; mono label top-left, coordinates and rotating badge right, tagline bottom-left, footer row bottom, frosted panels orbiting the truck, two cream cards on the sides joined by curved hairlines (desktop only), orange START A SCAN centred at the bottom. Mobile: truck centred, word fitted to width, cards hidden, panels reduced.

FORM: Editorial fashion-poster hero (ref2) fused with orbiting glass-panel product hero (ref1); seed: none (pinned) "match the references in docs/design-refs/ref1.png and ref2.png".

FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
