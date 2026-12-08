The project has not yet started.

- 2026-12-07: `docs/plan.md` written: files that change, the build in nine phases (0–8), risks and the tests that prove it (pytest, Vitest, Playwright, plus the hand walk-through). No code yet.
- 2026-12-07: Three mockups of the Dashboard and Pipeline in `docs/mockups/` (A Panels, B Focus, C Today), each an HTML file with a PNG screenshot beside it. They share sample figures from `mockup-data.js`. To redo the screenshots: `uv run --no-project --with playwright python docs/mockups/screenshot.py` (uses the installed Chrome). **B (Focus) chosen**; `docs/spec.md` §5 (Shell, Dashboard, Pipeline) updated to match it. A and C are kept for reference.
- 2026-12-07: `docs/spec.md` written: requirements and design for the MVP, with 13 concerns to confirm at the top.
- 2026-12-06: `docs/intent.md` refined after an interview: delete behaviour, Won/Lost side effects, stage probabilities, timeline rules, required fields, scale and quality bars.
