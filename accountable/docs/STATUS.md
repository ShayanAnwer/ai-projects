The MVP and dark mode are built, and `npm test` is green (158 backend, 333 frontend unit and 58 end-to-end tests).

## Install and run

You need **Node 24+**, **[uv](https://docs.astral.sh/uv/)**, **Google Chrome** (the end-to-end tests drive the installed Chrome) and **[gitleaks](https://github.com/gitleaks/gitleaks)** for `npm run check` (`winget install Gitleaks.Gitleaks`, `brew install gitleaks`, or a release binary on your PATH).

```
npm install      # frontend and test tools
uv sync          # Python 3.12 and the backend's packages
npm run dev      # backend on http://localhost:8000, app on http://localhost:5173
```

Open http://localhost:5173. The first start creates `backend/data/accountable.db` with sample data.

- `npm run seed`: wipe the database and put the sample data back.
- `npm run check`: everything below plus Prettier, ESLint, ruff, the complexity limit, tsc, ty and gitleaks; `npm run check:quick` leaves out the end-to-end tests; `npm run format` fixes the formatting.
- `npm test`: backend tests (pytest), then frontend unit tests (Vitest), then end-to-end tests (Playwright); stops at the first suite that fails. The end-to-end tests use their own ports (5174 and 8100), a temporary database and a production build of the frontend (in `frontend/dist-e2e`), so they can run while `npm run dev` is running, and never touch your data.
- If port 5173 or 8000 is taken, stop whatever is using it (often an earlier `npm run dev`) and try again.

## Log

- 2026-12-17: **Harness improved after dark mode.** Proof items in the plan were dropped twice in this change, so `AGENTS.md` now asks for each Proof item to be matched to a test before a change is called built, and `docs/REVIEW.md` checks them one by one. `docs/IMPROVE.md` now counts repeats within one change, leaves one-off mistakes to the review, and ends with a report to the person. The test counts at the top of this file were brought up to date.

- 2026-12-17: **Dark mode** (`docs/changes/dark-mode/`).
  - A toggle at the bottom of the sidebar, above the overdue note, switches between light and dark on every screen. The choice is kept in this browser's localStorage (`accountable-theme`). A short inline script in `index.html` applies it before the first paint, so a dark page never flashes light. Light is the default, and the device's own setting is ignored.
  - Every colour now lives in `frontend/src/styles/tokens.css`: the light set on `:root`, the dark set on `:root[data-theme='dark']` (`#04232E` page, black panels, Sea Mist ink, lighter `-text` shades). Stage colours in `stages.ts`, the charts, the board, dialogs, sheets and toasts all use token references. Text tokens were renamed to `--*-text`, and `--line` became `--divider`.
  - Light mode was compared pixel for pixel against screenshots taken before the change, on every screen, a form with errors and a delete dialog: no difference apart from the toggle.
  - Tests:
    - unit tests for the theme code and the toggle, and for the toggle's place in the sidebar
    - `tokens.test.ts`, which checks the contrast of every text and background pair in both modes, and fails if a colour is written outside `tokens.css`
    - `e2e/theme.spec.ts`: toggling, remembered after a reload with no flash, every section, dialogs and toasts
    - the axe checks now run in light and in dark mode
  - Screenshots of the dashboard and pipeline in both modes are in `docs/changes/dark-mode/`.

- 2026-12-16: **CI.** `.github/workflows/ci.yml` at the git root (one folder up; GitHub only reads workflows there) runs one job, `check`, on every push to any branch. It installs gitleaks 8.30.1 (checksum verified) and scans the whole repo's history first, then sets up Node 26 and the latest uv, installs with `npm ci` and `uv sync --locked`, and runs `npm run check` in `accountable/` with the runner's Google Chrome. On failure it uploads the Playwright HTML report, which Playwright now writes when `CI` is set. No secrets.

- 2026-12-16: **Hooks.**
  - A lefthook pre-commit hook: Prettier and `ruff format` on the staged files (re-staged after), then ESLint, `ruff check`, tsc, ty and `gitleaks git --pre-commit --staged`. No tests. Lefthook only reads its config from the git root, which is the `ai-projects` folder above this one, so a two-line `lefthook.yml` there pulls in `accountable/lefthook.yml`; every job is scoped to `accountable/` and skips commits that touch nothing here. `npm install` installs the hook (`prepare` script).
  - Claude Code hooks in `.claude/settings.json`: a Stop hook that runs `npm run check:quick` and sends a failure back once (it lets the next stop through, using `stop_hook_active`), and a PreToolUse hook that refuses changes to `.env` through Edit, Write, MultiEdit, NotebookEdit, or a Bash or PowerShell command that writes, moves or deletes it. Reading `.env` and editing `.env.example` are still allowed.

- 2026-12-16: **`npm run check` added.** It runs Prettier and ESLint (recommended TypeScript, React Hooks and jsx-a11y rules, no warnings allowed), `ruff format` and `ruff check`, a complexity limit of 15 per function (ESLint `complexity`, ruff `C901`), `tsc` and `ty`, gitleaks over the history and the working tree (the git-ignored `.env` is allowed), and `npm test`, which now fails below 80% unit test coverage. `npm run check:quick` leaves out the end-to-end tests; `npm run format` fixes the formatting.
  - The lint tools sit at the repo root with TypeScript 6, because typescript-eslint can't parse with TypeScript 7 yet (it has no JavaScript API). The frontend still builds and type-checks with TypeScript 7. ESLint is on 9 because jsx-a11y doesn't support 10 yet.
  - Fixes for what the checks found:
    - the four forms were split up to get under the complexity limit: default values in their own functions, and one helper for field errors
    - the revenue chart draws the current month's figure from a custom dot, not by writing to a variable during render
    - the board's keyboard handler reads the latest cards from a ref updated after render
    - the dashboard switches follow-up group from a link without calling setState in an effect
    - the organization/contact choosers name the list they control (`aria-controls`)
    - the backend gets new ids from `INSERT … RETURNING`, and its month figures and seed data are typed so ty passes
  - Bugs fixed along the way:
    - ticking a follow-up done on a record page said "Marked not done."
    - with both Probability and Value wrong, the deal form focused Value, though Probability is above it
    - three pipeline end-to-end checks read the board straight after a reload, before it loaded; they now wait, which fixes an occasional failure
  - Frontend unit test coverage went from about 40% to over 95%, with new Vitest tests for the routes, board, dashboard, charts, timeline, shell, forms and API client.

- 2026-12-16: **Docs reorganized for future changes.** No code changed.
  - `docs/intent.md` and `docs/plan.md` moved to `docs/changes/mvp/`. From now on each change gets its own folder, `docs/changes/<branch name>/`, with its `intent.md` and `plan.md`. Older log entries below name the old paths.
  - `docs/spec.md` rewritten to describe the whole product as it stands, starting with the problem statement from the MVP intent. The 13 concerns are now settled decisions in the sections they belong to. As-built details from this log are written in, such as the dark Qualified block, the straight-line revenue chart, Left/Right keyboard moves on the board and the test-only reseed endpoint.
  - `AGENTS.md`: read `docs/spec.md` first, and read only the current change's folder.
  - `docs/REVIEW.md`: a new pass flags code that `docs/spec.md` doesn't describe.

- 2026-12-08: **Compared with mockup B (Playwright screenshots at 1440 px) and fixed what differed.**
  - Revenue chart: straight segments in place of the smoothed curve, which overshot the real figures (it swung below $0 around September). Also a 3 px line, gridlines at $0/20k/40k/60k, the mockup's larger end dot, and the month's label above and to the left of the point, lifted clear of any higher point under it.
  - Deals won and lost: bars rounded at both ends, and no "0" at the baseline.
  - Kept on purpose: the darker Qualified blue (for contrast), 11 px axis text (the mockup's only looks smaller because its SVG is scaled down), 15 recent activities (the spec says 15; the mockup showed 6), and the sidebar sized to the window and fixed in place (it fills the height, as in the mockup).

- 2026-12-08: **`npm test` made reliable.**
  - Checked that `npm test` runs pytest, Vitest and Playwright and exits non-zero when any test fails (tried with a deliberately failing backend test and a failing Vitest test). Added a Testing section to `AGENTS.md`.
  - The end-to-end tests now run against a production build served by `vite preview` (`npm run serve:e2e` in `frontend/`), not the dev server. The dev server crashed now and then partway through a run on Windows (exit code 0xC0000409), which failed every test after it. The suite is also faster: about 1.6 minutes, down from 2.7–3.3.
  - Fixed a bug: deleting an activity sometimes showed no "Activity deleted." toast. The toast was in a `mutate` callback owned by the deleted timeline row, and TanStack Query skips those callbacks once the refetch has unmounted the row. It now uses `mutateAsync`.
  - Removed `shell: true` from the backend restart in `e2e/persistence.spec.ts` (`uv` is an .exe), which cleared Node's DEP0190 warning.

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
  - The end-to-end frontend runs with `--bypass-lock`, because Vite 8 otherwise refuses to start a second server alongside `npm run dev`.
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
