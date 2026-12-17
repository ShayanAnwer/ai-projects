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

## Testing

Run `npm test` from the repo root. It runs every test and exits non-zero if any fails:

1. backend unit tests (pytest, `backend/tests/`)
2. frontend unit tests (Vitest, `frontend/src/`)
3. end-to-end tests (Playwright with the installed Chrome, `e2e/`); they start their own backend and frontend on ports 8100 and 5174 with a temporary database, so nothing else needs to be running

It stops at the first suite that fails. Run one suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`. Run `npm test` before calling a piece of work done.
