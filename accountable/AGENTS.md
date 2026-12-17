# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read this first. It describes the whole product as it stands today and is the authority on what Accountable does
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: the coding standards; follow them when writing code
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, holding that change's `intent.md` (why and what) and `plan.md` (how it gets built)

Only read the folder for the current change, the one named after the branch you're on. The other folders are history: don't read them or treat them as requirements. `docs/changes/mvp/` is the first build.

When a change alters what the product does, update `docs/spec.md` as part of that change so it still describes the whole product.

Update `docs/STATUS.md` when you finish a piece of work

Before calling a change built, go through its `plan.md` Proof section one item at a time and point to the test that checks each one. Items are easy to drop silently when a nearby test seems to cover them. If one can't be tested or is no longer wanted, say so and why; don't leave it out.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md` to improve the harness.

## Checks and tests

Run `npm run check` from the repo root before calling a piece of work done. It stops at the first failure and exits non-zero if anything fails:

1. Prettier and ESLint for the frontend and `e2e/` (recommended TypeScript, React Hooks and jsx-a11y rules; no warnings allowed)
2. `ruff format` and `ruff check` for the backend
3. cyclomatic complexity of at most 15 per function (ESLint's `complexity`, ruff's `C901`)
4. `tsc` for the frontend, `ty` for the backend
5. gitleaks over the git history and the working tree (the git-ignored `.env` is allowed to hold secrets)
6. `npm test`: backend unit tests (pytest, `backend/tests/`) and frontend unit tests (Vitest, `frontend/src/`), each needing at least 80% coverage, then the end-to-end tests (Playwright with the installed Chrome, `e2e/`); these start their own backend and frontend on ports 8100 and 5174 with a temporary database, so nothing else needs to be running

`npm run check:quick` runs the same checks without the end-to-end tests. `npm run format` fixes the formatting (Prettier and `ruff format`). Run one test suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`.

Fix what the checks find; don't weaken a rule, raise a limit or add an ignore without asking.

## Hooks

- Git pre-commit (lefthook, `lefthook.yml`, pulled in by the `lefthook.yml` at the git root one folder up): formats the staged files, then runs ESLint and ruff on them, tsc and ty, and gitleaks on the staged changes. No tests, so it stays quick. `npm install` installs it.
- Claude Code (`.claude/settings.json`, scripts in `.claude/hooks/`):
  - when you finish a turn, `npm run check:quick` runs; if it fails you're sent back once with its output to fix it, and the next stop is let through
  - edits to `.env` are refused, by the file tools and by shell commands that write, move or delete it
