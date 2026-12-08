The MVP is built: all nine phases of `docs/plan.md` (0–8) are done and `npm test` is green (158 backend, 61 frontend unit and 46 end-to-end tests).

## Install and run

You need **Node 24+**, **[uv](https://docs.astral.sh/uv/)** and **Google Chrome** (the end-to-end tests drive the installed Chrome).

```
npm install      # frontend and test tools
uv sync          # Python 3.12 and the backend's packages
npm run dev      # backend on http://localhost:8000, app on http://localhost:5173
```

Open http://localhost:5173. The first start creates `backend/data/accountable.db` with sample data.

- `npm run seed`: wipe the database and put the sample data back.
- `npm test`: backend tests (pytest), then frontend unit tests (Vitest), then end-to-end tests (Playwright); stops at the first suite that fails. The end-to-end tests use their own ports (5174 and 8100) and a temporary database, so they can run while `npm run dev` is running, and never touch your data.
- If port 5173 or 8000 is taken, stop whatever is using it (often an earlier `npm run dev`) and try again.

## Log

- 2026-12-08: **Phase 8, polish and acceptance.**
  - The axe check (WCAG 2.1 AA) passes on every screen, a form with errors and a delete dialog. Fixes made along the way:
    - charts no longer take keyboard focus inside hidden regions;
    - darker text for the column "expected" figures;
    - the Qualified block on the dashboard now uses dark blue (`#0B6A8A`), so its white text passes;
    - pipeline cards and stage blocks are named from their visible text.
  - Keyboard fixes:
    - forms open with focus on their first field, not the Close button;
    - Left and Right arrows now move a picked-up card to the next column (before, they stepped within the column);
    - the screen-reader announcement says where the card will land.
  - Errors in a form focus the first bad field in on-screen order, for the browser's own checks and the server's alike.
  - Layout fixes:
    - the Value field no longer overlaps Expected close date;
    - the Deals table fits at 1440 px (the Late badge sits above the date);
    - the New block on the dashboard shows its expected figure in full.
  - Performance with the seed data:
    - API calls take 8–22 ms.
    - Moving between screens in the app takes 175–290 ms until the data shows. The exceptions are the dashboard, at about 370 ms, and one slow Deals reading of 361 ms. These were measured with Playwright against the unbundled Vite dev server, so they are upper bounds against the 300 ms target.
  - Walk-through: screenshots of every screen, the form errors and the delete dialog were checked by eye against the spec and mockup B. The console is clean on every screen; the end-to-end fixture fails any test that logs an error.
  - Not yet done: the hand walk-through in your own Chrome (criterion 10) still needs a person to do it.
- 2026-12-08: **Tests from the Proof section.**
  - Frontend unit tests (Vitest), 61 in all:
    - DataTable
    - forms (required fields, focus, probability on stage change, server 422 on the field)
    - DeleteConfirm
    - board figures and moving a card
    - chart data
    - query invalidation for each change
  - End-to-end tests (Playwright), 46 in all:
    - smoke, organizations, contacts, deals
    - pipeline (mouse drags across columns, within a column and into an empty one)
    - activities, Won, persistence (backend restart and `npm run seed`)
    - keyboard, states (backend unreachable, empty lists, missing records)
    - accessibility
  - Every end-to-end test starts from fresh seed data, with the date fixed to 10 Dec 2026.
  - The end-to-end Vite server runs with `--bypass-lock`, because Vite 8 otherwise refuses to start a second server alongside `npm run dev`.
- 2026-12-08: **Phase 7, dashboard.**
  - The revenue hero with its line chart, and three tiles.
  - Pipeline by stage, linking to the board.
  - The funnel (from stage history), and won and lost by month. Each chart has a hidden data table.
  - Follow-ups by Overdue, Today, Next 7 days and Later, with done and a 5-second Undo; recent activity.
- 2026-12-08: **Phase 6, pipeline board.**
  - dnd-kit columns, moving a card across or within them, saved on drop and put back if the save fails.
  - Column and board figures, Late cards, search dimming and Late only.
  - "Add deal" in each column; compact Won and Lost columns.
- 2026-12-08: **Phase 5, record pages and activities.**
  - Organization, contact and deal pages with their timelines.
  - The activity form: fixed "For" on a record page, searchable on the dashboard. Edit, delete and follow-up done.
  - The stage dropdown on the deal page.
- 2026-12-08: **Phase 4, tables, forms and deletes.**
  - DataTable with search, sort, empty and no-match states.
  - Side-panel forms with plain-words errors.
  - Delete confirmation built from the delete-impact counts.
  - The Organizations, Contacts and Deals lists.
- 2026-12-08: **Phase 3, frontend foundation.**
  - Tokens and fonts; the money, date, stage and validation helpers.
  - The API client and query hooks.
  - The shell, with sidebar counts, the overdue note and the server-down banner.
- 2026-12-08: **Phase 2, API.**
  - Routes for every resource, including `/move`, `/done`, delete impact, timelines, `/meta` and `/dashboard`.
  - 422 errors in plain words, naming the field.
  - Dashboard figures are checked against a hand-worked data set.
- 2026-12-08: **Phase 1, data model, rules and seed.**
  - SQLite through SQLAlchemy Core, with foreign keys on.
  - Every rule in spec §3 is in `services.py` with tests: stage changes, Won and Lost, moves, deletes, timelines and follow-ups.
  - Fixed sample data with stage history.
- 2026-12-08: **Phase 0, skeleton.** npm workspace and uv project; `npm run dev`, `npm run seed` and `npm test`; Playwright config with its own ports and database.
- 2026-12-07: `docs/plan.md` written: files that change, the build in nine phases (0–8), risks and the tests that prove it (pytest, Vitest, Playwright, plus the hand walk-through). No code yet.
- 2026-12-07: Three mockups of the Dashboard and Pipeline in `docs/mockups/` (A Panels, B Focus, C Today), each an HTML file with a PNG screenshot beside it. They share sample figures from `mockup-data.js`. To redo the screenshots: `uv run --no-project --with playwright python docs/mockups/screenshot.py` (uses the installed Chrome). **B (Focus) chosen**; `docs/spec.md` §5 (Shell, Dashboard, Pipeline) updated to match it. A and C are kept for reference.
- 2026-12-07: `docs/spec.md` written: requirements and design for the MVP, with 13 concerns to confirm at the top.
- 2026-12-06: `docs/intent.md` refined after an interview: delete behaviour, Won/Lost side effects, stage probabilities, timeline rules, required fields, scale and quality bars.
