# CLAUDE.md — Tape-Truth

Read `docs/PRD.md` (why), `docs/SRS.md` (what, with FR/NFR ids) and `docs/TRS.md` (how) before coding.
Note: the docs live in `docs/`, not the repo root, even where TRS §8 shows them at the root.

## Rules
- Follow the build order in `docs/TRS.md §11`. Finish and test each step before the next.
- Reference requirement ids (e.g. FR-10) in commit messages and code comments where relevant.
- All thresholds and constants go in `api/config.py`. Never hard-code them.
- Analysis code must be pure functions (numpy arrays in, dataclasses out) so it is unit-testable.
- Every analysis module gets pytest tests using synthetic fixtures from `scripts/make_synthetic.py`.
- Never commit `.env`, signing keys or real inspection images.
- Keep the UI simple: large buttons, one action per screen, i18n strings only (no inline text).
- Label visibility distance as "indicative" everywhere it is shown.

## Commands
- API: `cd api && uvicorn main:app --reload`
- Web: `cd web && npm run dev -- --host` (open on phone over LAN; camera needs HTTPS → use `vite-plugin-mkcert` or ngrok)
- Tests: `cd api && pytest -q`
- Evaluate real data: `python scripts/evaluate.py data/labels.csv`
