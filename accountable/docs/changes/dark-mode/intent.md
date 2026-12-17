# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

The toggle sits at the foot of the sidebar, above the overdue note: an icon button with a visible label ("Dark mode" in light mode, "Light mode" in dark mode). The sidebar is on every screen, including Page not found, so this one control covers every page.

The dark palette is built from Midnight (`#073B4C`): the page and panels in deep shades of Midnight, light text, and the brand fills (Sea Green, Marigold, Coral, Cerulean, Raspberry, Sea Mist, neutral) kept, with lighter text shades where needed to pass contrast.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
4. The existing axe (WCAG 2.1 AA) checks also run in dark mode: every screen, the form with errors and the delete dialog.
5. docs/spec.md is updated: dark mode leaves "Not in the product", and the dark tokens, the toggle and its remembered choice are described.
