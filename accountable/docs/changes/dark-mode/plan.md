# Plan: dark mode

How the change in `intent.md` gets built. `docs/spec.md` already describes the finished product: the toggle, the remembered choice and the light and dark colour tokens.

## Files that change

### Frontend

- `frontend/index.html`: a short inline script in `<head>` that reads the saved mode and sets `data-theme` on `<html>` before the first paint, so a dark page never flashes light.
- `frontend/src/styles/tokens.css`: the single home of every colour. The light set stays on `:root`; the dark set goes on `:root[data-theme='dark']`. Tokens are renamed to the spec's names (`--sea-green-text`, `--marigold-text`, `--coral-text`, `--cerulean-text`, `--raspberry-text`, `--divider`), and new tokens are added for the colours now written out in components: `--on-fill` (white text on dark fills), `--overlay`, `--shadow`, `--shadow-lift`, `--shadow-dialog`, `--hover`, `--chart-axis`, `--chart-label-bg`, the stage tints and the badge fills.
- `frontend/src/styles/global.css`: swap the `#fff` values and old token names for the new ones; colour Sonner's toasts from the tokens through its CSS variables (`--normal-bg`, `--normal-text`, `--normal-border`).
- `frontend/src/lib/theme.ts` (new): the `Theme` type, `readTheme()` (light when nothing valid is saved, or when storage throws), `saveTheme()`, `applyTheme()` and a `useTheme()` hook.
- `frontend/src/components/shell/ThemeToggle.tsx` (new): the toggle button (Lucide `Moon` / `Sun`, label "Dark mode" / "Light mode").
- `frontend/src/components/shell/Shell.tsx` and `Shell.module.css`: place the toggle at the foot of the sidebar, above the overdue note.
- `frontend/src/lib/stages.ts`: stage colours, tints, badge fills and badge text become `var(--…)` references, not hex values.
- `frontend/src/components/charts/Charts.tsx`: every hard-coded colour (axis, gridlines, tooltip, line, area gradient, dot, label, reference line, bars, funnel text) comes from the tokens.
- `frontend/src/routes/Dashboard.tsx` and `Dashboard.module.css`: the Won and Lost legend dots and the `#fff` text use tokens.
- `frontend/src/components/board/Board.module.css`, `dialogs/Dialogs.module.css`, `forms/Forms.module.css`, `table/DataTable.module.css`, `timeline/Timeline.module.css`, `routes/Pages.module.css`, `routes/Pipeline.module.css`: replace `rgb(…)` overlays, shadows and hover fills with tokens, and the old token names with the new ones.

### Tests

- `frontend/src/lib/theme.test.ts` (new), `frontend/src/components/shell/ThemeToggle.test.tsx` (new), `frontend/src/styles/tokens.test.ts` (new), updates to `Shell.test.tsx`, `stages.test.ts`, `Charts.test.tsx` and `Badges.test.tsx`.
- `e2e/theme.spec.ts` (new), `e2e/a11y.spec.ts` (run in both modes), `e2e/fixtures.ts` (a helper that opens a page in a given mode).

### Docs

- `docs/spec.md`: bring the token table in line with any token the work keeps or adds that the table doesn't show yet (see Risks).
- `docs/STATUS.md`: record dark mode as done.
- `docs/changes/dark-mode/`: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png`.

No new dependencies. No backend changes.

## Order of work

### Phase 1: baseline

1. With the app as it is today, save light-mode screenshots of every screen, a form with errors and a delete dialog to the scratchpad, at 1440 × 900 with the e2e seed data and fixed "today". These are the reference for "light mode looks exactly as it does today".

### Phase 2: every colour in tokens (light mode only, no visible change)

2. Rename tokens to the spec's names and update every use.
3. Add the new tokens and move each hard-coded colour into them: `stages.ts`, `Charts.tsx`, `Dashboard.tsx`, the CSS modules and `global.css`. Light values stay exactly the same.
4. Add the guard test that fails if a hex or `rgb()` colour appears outside `tokens.css`.
5. Compare against the Phase 1 screenshots with Playwright's image comparison: no pixel changes. Run `npm run check`; the existing tests must pass untouched.

### Phase 3: mode switching

6. `lib/theme.ts` and its tests.
7. The inline script in `index.html`.
8. `ThemeToggle` in the sidebar and its tests. At this point the toggle flips `data-theme`, but the dark set is still empty.

### Phase 4: the dark palette

9. Fill in the dark token set from the spec's table: `#04232E` page, black panels, Sea Mist ink, lighter `-text` shades, `--divider` at 15%, stage tints at about 12% over the page, no panel shadow, a black overlay.
10. Add the contrast unit test over the token pairs in both modes.
11. Walk every screen in dark mode in a real browser: the shell, the dashboard and its charts, tooltips, the tables, record pages, timelines, the pipeline while dragging, forms with errors, comboboxes, the delete dialog, toasts, the unreachable-server banner, empty states and Page not found. Fix what looks wrong in the tokens only.

### Phase 5: proof and docs

12. `e2e/theme.spec.ts`, and `a11y.spec.ts` running in both modes.
13. Compare light mode once more against the Phase 1 screenshots.
14. Save the four screenshots to `docs/changes/dark-mode/`.
15. Update `docs/spec.md` if the token table moved, and `docs/STATUS.md`. Run `npm run check`.

## Risks

- **Light mode drifting.** Renaming tokens and moving dozens of colours can change light mode by accident. Phase 2 makes no visible change and is checked pixel by pixel against the baseline before any dark work starts.
- **The code and the spec's token table don't match.** The code has tokens the spec doesn't show (`--ink-faint`, `--line`, `--coral-dark` `#A3401F`, `--neutral-dark`, four tints), and the spec says `--coral-text` is Midnight in light mode, where the code uses `#A3401F`. Light mode must not change, so the code's values win and the spec's table is corrected to match.
- **SVG colours in Recharts.** Settled: Chrome resolves `var(--…)` in SVG `fill`, `stroke` and `stop-color` attributes, checked before the charts were changed. Chart marks are set through SVG attributes. Whether `var(--…)` works in those attributes and in the gradient's `stopColor` must be checked in Chrome early in Phase 2. Fallback: set them through `style` rather than attributes, or read the computed token values in a small hook that re-renders when the mode changes. That hook keeps the colours in tokens but adds code, so it is only for when the first option fails.
- **A flash of light mode on reload.** The module script in `main.tsx` runs after the page is parsed, too late to stop it. The inline script in `<head>` fixes it but repeats a few lines of `theme.ts`, such as the storage key. Keep that copy to three lines, and have an e2e test catch any drift.
- **Storage unavailable.** `localStorage` can throw (blocked storage, some private modes). `readTheme` and `saveTheme` catch the error and fall back to light, without a console error, because any console error fails the e2e tests.
- **Dialogs, sheets, comboboxes and toasts render in portals** outside the app root. Putting `data-theme` on `<html>` rather than on the app root covers them.
- **Black panels on the darker-blue page** are what the brand guide asks for, but panels end up darker than the page with no visible shadow. Phase 4's walk-through and the screenshots are where you judge this. Changing it means changing the brand guide.
- **Secondary buttons in dark mode** are black on `#04232E` (1.29:1). Their text passes AA, but the edge of the button barely shows.
- **Slower e2e run.** Running axe in both modes doubles the accessibility tests: nine more test runs.
- **jsdom can't resolve CSS variables**, so unit tests can't check rendered colours. Contrast is proven on the token values by a unit test, and on the real page by axe in Chrome.

## Proof

### Unit tests (Vitest)

- `theme.test.ts`:
  - light by default
  - reads a saved "dark"
  - an unknown saved value gives light
  - storage that throws gives light and logs nothing
  - saving writes the value
  - applying sets `data-theme` on `<html>`
- `ThemeToggle.test.tsx`:
  - shows "Dark mode" with the moon icon in light mode
  - clicking switches to dark: the label becomes "Light mode", `data-theme` is dark and the choice is saved
  - clicking again switches back
  - works from the keyboard
- `Shell.test.tsx`: the toggle is in the sidebar above the overdue note, and is there on Page not found.
- `tokens.test.ts`:
  - every token has a light and a dark value
  - every text-on-background pair the spec lists passes 4.5:1 (3:1 for the focus ring and large figures) in both modes, with the WCAG formula written into the test
  - no hex or `rgb()` colour appears in `frontend/src` outside `tokens.css`
- `stages.test.ts`, `Badges.test.tsx`, `Charts.test.tsx`: stage and chart colours are token references, not hex values.
- Frontend coverage stays at 80% or more.

### End-to-end tests (Playwright)

- `e2e/theme.spec.ts`:
  - a first visit is in light mode, and the toggle reads "Dark mode"
  - clicking it turns the page dark: `data-theme="dark"`, and the page background computes to `#04232E`
  - after a reload the page is still dark, and `data-theme` is already dark when the document loads, before the app renders, so there is no flash
  - the toggle is on every section, a record page and Page not found, and the mode carries across navigation
  - switching back to light survives a reload
  - a toast, a dialog and a chart tooltip take dark colours
- `e2e/a11y.spec.ts`: the existing checks (every screen, a form with errors, a delete dialog) run once in light mode and once in dark, with no serious or critical axe violations.
- All existing e2e tests pass unchanged, in light mode by default.

### Other proof

- Light mode matches the Phase 1 baseline pixel for pixel, apart from the toggle.
- `docs/changes/dark-mode/` holds the four screenshots: dashboard and pipeline, light and dark.
- A walk-through by hand in a real browser in both modes, with no console errors.
- `npm run check` passes.
