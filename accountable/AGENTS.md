# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run `npm test` from the repo root. It runs every test and exits non-zero if any fails:

1. backend unit tests (pytest, `backend/tests/`)
2. frontend unit tests (Vitest, `frontend/src/`)
3. end-to-end tests (Playwright with the installed Chrome, `e2e/`); they start their own backend and frontend on ports 8100 and 5174 with a temporary database, so nothing else needs to be running

It stops at the first suite that fails. Run one suite with `npm run test:backend`, `npm run test:frontend` or `npm run test:e2e`. Run `npm test` before calling a piece of work done.
