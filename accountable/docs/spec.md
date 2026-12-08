# Spec: the Accountable MVP

This spec turns `docs/intent.md` into requirements and a design for the MVP. It follows `docs/TECH_STACK.md` and the brand guidelines (`.claude/skills/brand`). Where the intent left a choice open, this spec makes it and says so.

---

## Concerns and decisions to confirm

These need a yes from the product owner before or during the build. Each one has a proposed answer, which the rest of the spec assumes.

1. **A deal requires an organization, but deleting an organization leaves its deals with none.** Proposed: the organization stays required whenever a deal is created or saved from a form. A deal left without one by a delete is still shown everywhere, marked "No organization", and its edit form will not save until an organization is chosen. Moving it on the pipeline still works.
2. **Brand colours vs WCAG AA.** White text on Cerulean `#118AB2` is about 4.0:1 and on Raspberry `#EF476F` about 3.6:1, below the 4.5:1 AA needs for normal text. Sea Green and Marigold are too light for text on white (the brand says so). Proposed: the brand colours fill large areas, chart marks, dots and badges with Midnight text; for small text, and for buttons with white text, use the darker shades in [Colour tokens](#colour-tokens), which all pass 4.5:1.
3. **Six pipeline stages, five brand colours, and a brand rule about their order.** The brand says Sea Green, Marigold, Coral first, then Cerulean, then Raspberry. A pipeline has six stages, and Raspberry is also the alert colour used for late deals and overdue follow-ups. Proposed: New = neutral (Sea Mist), Qualified = Cerulean, Proposal = Marigold, Negotiation = Coral, Won = Sea Green, Lost = neutral grey-blue. Raspberry is kept for alerts and deletes only. Charts with two or three series follow the brand order exactly.
4. **Fonts and "no internet connection".** Google Fonts are loaded from the web. Proposed: bundle the three fonts with the app through the `@fontsource` npm packages, so they work offline.
5. **What the funnel counts.** "How much value reaches each stage" needs to know the furthest stage a deal reached, including deals now Lost. Proposed: a deal counts towards every stage up to the furthest open stage it has ever been in, worked out from its stage-change history (a deal created at Proposal counts as having passed New and Qualified). Won deals count in every stage plus Won. Sample data includes stage-change history so this works from the first start.
6. **Stage-change entries are a fourth kind of activity.** The intent lists three activity types (note, call, email) and also asks for automatic "Moved from X to Y" entries. Proposed: store them as activities of type `stage_change`. They show in timelines and recent activity, cannot be edited or deleted by hand, cannot be chosen in the activity form, and are deleted with their deal.
7. **A deal's activity on its main contact's timeline is worked out when read.** If a deal's main contact changes, its activities move to the new contact's timeline. If the deal loses its main contact, they show only on the deal.
8. **Moving a deal out of Won or Lost.** The intent only says what happens on the way in. Proposed: moving a Won or Lost deal back to an open stage keeps its close date (the user can edit it) and takes the new stage's probability. The contact stays a customer. Nothing else changes.
9. **Probability set by hand in the same save as a stage change.** Proposed: in the deal form, changing the stage fills in that stage's usual probability; if the user then changes the probability before saving, their value is kept. On the board, a move always takes the new stage's probability.
10. **"Today" and time zones.** Proposed: "today" is the local date of the computer running Accountable. Close dates and follow-up dates are plain dates. An activity's "when" is a local date and time, defaulting to now, so a timeline has a stable newest-first order.
11. **Dashboard time range.** Proposed: monthly charts cover the last 12 months, including the current one. Follow-ups show every open follow-up, grouped as Overdue, Today, Next 7 days and Later.
12. **The Deals table's order vs the board's order.** A deal's place within its column is only used on the board. The Deals table sorts by its own columns.
13. **Node version.** The stack names Node 26 and allows 24 or later. The root `package.json` sets `"engines": {"node": ">=24"}`.

---

## 1. Scope

In: the five sections (Dashboard, Organizations, Contacts, Deals, Pipeline), the four kinds of record, record pages with timelines, activity logging with follow-ups, sample data, the three npm commands, tests.

Out (from the intent): sign-in and users, dark mode, phone layouts, AI, integrations, other currencies, reports beyond the dashboard, tags and custom fields, editable stages, import and export.

Target screen: laptop and desktop, 1280 px wide and up; usable down to 1024 px.

---

## 2. Data model

SQLite file at `backend/data/accountable.db` by default, overridable with the `ACCOUNTABLE_DB_PATH` environment variable (used by tests). Tables are defined with SQLAlchemy Core. All ids are integer primary keys. Every table has `created_at` and `updated_at` (UTC timestamps). Foreign keys are enforced (`PRAGMA foreign_keys=ON`).

### organizations

| Column | Type | Rules |
|---|---|---|
| name | text | required, trimmed, 1–200 chars |
| website | text | optional; if given, must look like a URL (scheme added if missing) |
| industry | text | optional, free text with suggestions from existing values |
| notes | text | optional |

### contacts

| Column | Type | Rules |
|---|---|---|
| name | text | required |
| email | text | optional; if given, a valid email address |
| phone | text | optional, free text |
| job_title | text | optional |
| organization_id | int, nullable | FK → organizations, `ON DELETE SET NULL` |
| status | enum `lead` · `qualified` · `customer` | required, default `lead` |

### deals

| Column | Type | Rules |
|---|---|---|
| name | text | required |
| organization_id | int, nullable in the database | FK, `ON DELETE SET NULL`; required by the API on create and update (concern 1) |
| contact_id | int, nullable | main contact, FK, `ON DELETE SET NULL` |
| stage | enum `new` · `qualified` · `proposal` · `negotiation` · `won` · `lost` | required |
| value | integer cents | required, ≥ 0; shown in US dollars |
| probability | int 0–100 | defaults to the stage's usual probability |
| close_date | date, nullable | expected close date; the actual one once Won or Lost |
| position | int | order within its stage column on the board |

Usual probabilities: New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0.

Derived, not stored:
- **open**: stage is not Won or Lost.
- **late**: open and `close_date < today`.
- **expected revenue**: `value × probability / 100`.

### activities

| Column | Type | Rules |
|---|---|---|
| type | enum `note` · `call` · `email` · `stage_change` | required; `stage_change` only by the system |
| contact_id | int, nullable | FK, `ON DELETE CASCADE` |
| deal_id | int, nullable | FK, `ON DELETE CASCADE` |
| description | text | required |
| occurred_at | local datetime | required, defaults to now |
| follow_up_date | date, nullable | optional |
| done | bool | default false; only meaningful with a follow-up date |
| from_stage, to_stage | enum, nullable | set on `stage_change` only |

Exactly one of `contact_id` and `deal_id` is set (check constraint).

---

## 3. Business rules

All of these live in the backend, in one service module, so the API and the tests share them.

1. **Stage change** (from the board, the deal form or the API), when the stage actually differs:
   - Probability becomes the new stage's usual one (unless concern 9 applies).
   - A `stage_change` activity is added to the deal: "Moved from Proposal to Negotiation".
   - To **Won** or **Lost**: `close_date` becomes today.
   - To **Won**: if there is a main contact, its status becomes `customer`.
   - All in one transaction.
2. **New deal** gets the usual probability of its stage unless one is given, and is placed at the top of its column unless a position is given.
3. **Board move**: `POST /api/deals/{id}/move {stage, index}` puts the deal at `index` in the target column and renumbers that column (and the source column) 0..n−1 in one transaction. Tens of deals make renumbering cheap.
4. **Deletes**:
   - Organization: its contacts and deals stay, with no organization.
   - Contact: its own activities are deleted; its deals stay, with no main contact.
   - Deal: its activities are deleted.
5. **Delete preview**: `GET /api/{kind}/{id}/delete-impact` returns the counts the confirm dialog shows.
6. **Timelines**, newest first by `occurred_at`:
   - Deal: its activities.
   - Contact: its activities, plus the activities of deals where it is the main contact.
   - Organization: activities of all its contacts and all its deals, without repeats.
7. **Follow-ups**: an activity with a `follow_up_date` and `done = false` is an open task. Overdue when the date is before today.

---

## 4. API

FastAPI under `/api`, JSON. Money goes over the wire as integer cents (`value_cents`); the frontend formats it. Dates are ISO strings. Validation errors return 422 with `{field, message}` per problem, in plain words ("Enter a valid email address"), so forms can show them next to the field.

| Method & path | Purpose |
|---|---|
| `GET /api/health` | backend up |
| `GET/POST /api/organizations`, `GET/PUT/DELETE /api/organizations/{id}` | CRUD; list includes contact and deal counts and open pipeline value |
| `GET /api/organizations/{id}/timeline` | timeline |
| `GET/POST /api/contacts`, `GET/PUT/DELETE /api/contacts/{id}` | CRUD; list includes organization name |
| `GET /api/contacts/{id}/timeline` | timeline |
| `GET/POST /api/deals`, `GET/PUT/DELETE /api/deals/{id}` | CRUD; list includes org and contact names, `late`, `expected_cents` |
| `POST /api/deals/{id}/move` | board move (stage + index) |
| `GET /api/deals/{id}/timeline` | timeline |
| `POST /api/activities`, `PUT/DELETE /api/activities/{id}` | log, edit, delete (not `stage_change`: 409) |
| `PATCH /api/activities/{id}/done` | mark a follow-up done or not done |
| `GET /api/{kind}/{id}/delete-impact` | counts for the confirm dialog |
| `GET /api/dashboard` | every dashboard figure in one response |
| `GET /api/meta` | stages with usual probabilities, statuses, activity types, industries in use |

Lists return everything (no paging). Search and sort happen in the browser.

---

## 5. Screens

### Shell

The chosen design is mockup B, "Focus" (`docs/mockups/b-focus.html` and `.png`). Where this section and the mockup differ, this section wins.

- Left sidebar, a white rounded panel floating on the `#F0F4F5` page with a 16 px gap around it: the Accountable wordmark at the top (Instrument Sans, semibold, Midnight, with a round Sea Green mark), then Dashboard, Organizations, Contacts, Deals, Pipeline, each with an icon (Lucide). Organizations, Contacts and Deals show their record count in a small Mono pill. The current section has a Sea Green tint pill behind it and bold text. At the bottom, a small note on the page background when follow-ups are overdue ("3 follow-ups overdue. The oldest is from 2 Dec."), linking to the dashboard's follow-ups; hidden when none are.
- Content area with a small uppercase eyebrow line above the page title (the date on the dashboard, a count elsewhere: "15 open deals"), and the page's action buttons on the right ("New deal").
- If `/api/health` fails, a Raspberry-dark banner across the content: "Can't reach the Accountable server. Check that it's running, then try again." with a Retry button. Each screen shows the same message in place of its data when its request fails.

### Dashboard

A grid of white rounded panels (14 px radius on this screen). Header buttons: "Log activity" (secondary) and "New deal" (primary). Logging from the dashboard opens the activity form with a searchable "For" combobox listing contacts and deals; from a record page that field is filled in and fixed.

1. **Revenue hero** (two thirds wide): on the left, "Revenue won this month" with the figure very large in JetBrains Mono ("$48,500"), "USD · 2 deals won" under it, a Sea Green tint pill with the change against last month ("+28% on November"), and the greeting line in Instrument Serif italic. On the right, the **revenue won by month** line chart, last 12 months, Sea Green line with a soft area under it (the one gradient on the page) and a Midnight label on the current month's point.
2. **Three figure tiles** stacked beside the hero: Open pipeline (value, "15 open deals"), Expected revenue (open deals, value × probability, change on last month), Deals won this month (count, change on last month). Each figure in JetBrains Mono with a small "USD" after money; each tile has a rounded icon square tinted in Cerulean, Marigold or Sea Green with the matching dark icon.
3. **Open pipeline by stage** (full width): one block per open stage, filled in its stage colour, side by side, each block's width proportional to its value. Each block shows the stage name, deal count, value (Mono, large) and "expected · usual probability" ("$29,625 expected · 25%"). White text on Qualified, Midnight on the others. Under the blocks: open deals count, total value and expected revenue on the left, and on the right the late deals' count and value in Raspberry dark ("3 late deals worth $78,000 USD"). Clicking a block opens the Pipeline.
4. **Sales funnel**: vertical columns, New to Won, each one's height the value that reached that stage (concern 5), in its stage colour, with the value above. Between columns a faint band in the next stage's colour joins them, with the conversion from the stage before under it ("77%").
5. **Deals won and lost by month**: bars above and below a line, last 12 months. Won goes up in Sea Green, Lost goes down in neutral grey-blue.
6. **Follow-ups**: a segmented control with Overdue · Today · Next 7 days · Later and a count on each; Overdue's count is a Raspberry pill. It opens on Overdue when there are any, otherwise on the first group that has some. Each row: a done checkbox, the description, the type ("Call for", "Email for") with the contact or deal as a link, and the date. Overdue rows add a clock icon and "5 days late" in Raspberry dark. Ticking shows a 5-second "Marked done. Undo" toast. Each group says when it is empty: "Nothing overdue."
7. **Recent activity**: the last 15 activities across everything, stage changes included, as a vertical timeline with a type chip per entry (stage changes in a Sea Green tint), the record as a link and a relative time ("2 hours ago").

Layout from top: hero and tiles; pipeline by stage; funnel (5 columns of 12) and won/lost (7); follow-ups (7) and recent activity (5).

Charts: Recharts. Tooltips show full figures with USD. Each chart has a visually hidden table of its data for screen readers.

### Tables (Organizations, Contacts, Deals)

Built with TanStack Table. Shared parts:

- A toolbar with a search box (filters all text columns as you type, case-insensitive), any filters, and the "New …" button.
- Sortable column headings (click toggles ascending, descending; `aria-sort` set). A sort arrow shows on the sorted column.
- The row name links to the record page. Each row ends with Edit and Delete icon buttons, each with a label for screen readers.
- Empty states: "No organizations yet. Add your first one." with the add button; for a search with no results: "No contacts match "acme"." with a Clear search link.
- Row count under the table: "25 deals".

Columns:

- **Organizations**: Name, Industry, Website, Contacts, Open deals, Open pipeline (USD).
- **Contacts**: Name, Organization, Job title, Email, Phone, Status (badge). Filter: segmented control All · Lead · Qualified · Customer, with counts.
- **Deals**: Name, Organization, Main contact, Stage (badge), Value, Probability, Expected, Close date. Filter: All · Open · Won · Lost. A late deal's row shows a Raspberry "Late" badge with a clock icon next to the close date, and the date in Raspberry dark. Numbers are right-aligned in JetBrains Mono.

### Record pages

Two columns: details on the left (about one third), timeline on the right.

- **Organization**: details panel (name, industry, website link, notes) with Edit and Delete; panels listing its contacts and its deals (with "Add contact" and "Add deal" pre-filled with this organization); timeline of all its activity.
- **Contact**: details (status badge, organization link, job title, email as `mailto:`, phone); deals where they are the main contact; timeline; "Log activity" button.
- **Deal**: details (stage badge with a stage dropdown to change it, value, probability, expected revenue, close date with Late badge, organization and contact links); timeline; "Log activity" button.

**Timeline**: a vertical list, newest first. Each entry: type icon in a small round chip (note, call, email, stage change), description, the time, and where it was logged when it is not this record ("on deal Acme renewal"). Follow-ups show their date and a done checkbox, overdue ones in Raspberry dark. Note, call and email entries have Edit and Delete in a small menu. Empty: "Nothing logged yet."

### Pipeline

- Six columns, one per stage, scrolling sideways if the window is narrow. Each column's background is its stage colour at a light tint. Won and Lost columns are narrower (about 156 px) with compact cards: name, value (short form, "$18k") and close date.
- Page header: Open deals total value and expected revenue (USD) next to "New deal".
- Toolbar: a search box that dims cards whose name, organization or contact does not match, and a segmented control All deals · Late only. Neither changes the column figures.
- Column header: stage name with its colour dot and a count pill, total value (Mono, large), expected revenue under it (Won and Lost show only the total), and a thin bar showing the column's share of the open pipeline. Figures update as soon as a card is dropped (optimistic update, rolled back with an error toast if the save fails).
- Card: value (Mono) at the top with contact initials, or the Raspberry "Late" badge if late; then deal name and organization; a thin bar filled to the probability in the stage colour; then the probability and close date (Raspberry dark when late). Clicking opens the deal.
- Drag and drop with dnd-kit (`@dnd-kit/core` + `@dnd-kit/sortable`): drop anywhere in any column, including reordering within one. Keyboard: focus a card, Space to pick up, arrow keys to move, Space to drop, Escape to cancel, with screen-reader announcements ("Moved Acme renewal to Negotiation, position 2 of 4").
- An "Add deal" row at the top of each open-stage column opens the new deal form with that stage set; the deal appears at the top of that column.

### Forms and dialogs

- Forms open in a right-hand side panel (Radix Dialog as a sheet) so the page stays in view. Built with React Hook Form + Zod, mirroring the backend rules; server errors are mapped to the same fields.
- Every field has a visible label. Required ones are marked "Required" in the label text, not with colour alone.
- On a failed save, each bad field shows a message under it in Raspberry dark with an icon, and focus moves to the first one.
- Selects for organization and contact are searchable comboboxes. In the deal form, the contact list is filtered to the chosen organization's contacts first, with an option to show all.
- Value field takes dollars with a `$` prefix and "USD" suffix; stored as cents.
- **Delete confirm** (Radix AlertDialog): title "Delete Northwind Traders?", body from delete-impact, for example "Its 3 contacts and 2 deals will be kept, with no organization. This can't be undone." Buttons: Cancel (focused by default), Delete (Raspberry dark, white text).
- Toasts (Sonner) confirm saves and deletes: "Deal saved."

### Keyboard and focus

All actions reachable by keyboard. Visible focus ring: 2 px Cerulean-dark outline with a 2 px offset. Dialogs trap focus and return it to the button that opened them. A "Skip to content" link. Tab order follows reading order.

---

## 6. Visual design

### Type

- Instrument Sans for headings and body. Page titles 28/36 semibold; panel titles 16/24 semibold; body 14/20; table text 14/20; small labels 12/16 medium, letter-spaced, Midnight at 70%.
- Instrument Serif for the occasional accent only: the dashboard greeting line ("Good morning. Here's how sales are going.") in italic.
- JetBrains Mono for money, percentages, counts, dates in tables and ids, with tabular figures.
- Fonts bundled via `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`.

### Colour tokens

| Token | Value | Use |
|---|---|---|
| `--ink` | Midnight `#073B4C` | text, icons |
| `--ink-muted` | `#073B4C` at 70% | secondary text |
| `--page` | `#F0F4F5` | page background |
| `--panel` | `#FFFFFF` | panels and cards |
| `--sea-green` | `#06D6A0` | primary fills, Won, primary button (Midnight text) |
| `--sea-green-dark` | `#04785A` | Sea Green text on white |
| `--marigold` | `#FFC145` | Proposal, secondary fills (Midnight text) |
| `--marigold-dark` | `#8A5A00` | Marigold text on white |
| `--coral` | `#F78C6B` | Negotiation, tertiary fills (Midnight text) |
| `--cerulean` | `#118AB2` | Qualified, information fills |
| `--cerulean-dark` | `#0B6A8A` | links, focus ring, white-text info buttons |
| `--raspberry` | `#EF476F` | late, overdue, alert fills and dots |
| `--raspberry-dark` | `#C0244B` | alert text, error messages, Delete button |
| `--sea-mist` | `#CDD8DB` | New stage, neutral fills, dividers inside panels |
| `--neutral` | `#7D9AA4` | Lost stage, Lost bars |

Badges use the fill colour at about 20% on white with the matching dark text (Midnight for Marigold and Coral), so they pass AA.

### Surfaces and shape

- Panels: white, 12 px radius, no outline, a very soft shadow (`0 1px 2px rgb(7 59 76 / 6%)`). No single-edge borders, no rule across the top of the page.
- Cards on the board: white, 10 px radius, lift a little on hover and while dragging.
- Buttons: primary Sea Green with Midnight text; secondary white with Midnight text on the page background; destructive Raspberry dark with white text. 8 px radius, 36 px tall.
- 8 px spacing grid. Gradients only on the revenue line chart's area.

### Words

Plain and short. "New deal", "Log activity", "Mark done". No exclamation marks. Money always with its currency: figures in tables and cards under headings or labels that say USD, and in full text as "$12,500 USD". Dates as "12 Dec 2026"; relative times in timelines ("Yesterday, 14:30").

---

## 7. Frontend structure

`frontend/` (Vite + React + TypeScript):

- `src/api/` typed fetch client and TanStack Query hooks; mutations invalidate the lists, record pages and dashboard they affect, so every screen reflects a change at once.
- `src/routes/` React Router: `/` dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`.
- `src/components/` shell, DataTable, forms, timeline, badges, dialogs, charts, board.
- `src/lib/` money and date formatting, stage metadata (labels, colours, probabilities).
- `src/styles/` tokens as CSS custom properties; CSS Modules for components.

Libraries: React Router, TanStack Query, TanStack Table, Recharts, dnd-kit, React Hook Form, Zod, Radix UI primitives, Sonner, Lucide icons, date-fns, @fontsource.

Vite dev server on port 5173 proxies `/api` to the backend on 8000.

---

## 8. Backend structure

`backend/accountable/`:

- `db.py` engine, metadata and tables; creates the schema and seeds when the database file is new.
- `schemas.py` Pydantic models for requests and responses.
- `services.py` the business rules in section 3.
- `routes/` one router per resource, plus dashboard.
- `seed.py` sample data, run on a new database and by `npm run seed`.
- `main.py` the FastAPI app.

Dependencies via `uv add`: fastapi, uvicorn, sqlalchemy, pydantic, email-validator; dev: pytest, httpx.

---

## 9. Sample data

Generated in code, dates relative to the day it runs, fixed random seed so it is the same every time.

- 10 organizations across software, manufacturing, healthcare, retail, logistics, finance, education, hospitality and construction, most with websites and some with notes.
- 25 contacts: about 9 leads, 7 qualified, 9 customers, at most organizations, 2 with no organization.
- 25 deals: about 4 New, 4 Qualified, 4 Proposal, 3 Negotiation, 6 Won (spread over the last 6 months), 4 Lost. Open deals have close dates in the next 3 months, and 3 of them are late. Values from $3,000 to $120,000. Each has stage-change history that leads to its current stage.
- About 50 activities: notes, calls and emails on contacts and deals over the last 3 months, plus the stage changes; 8 open follow-ups (3 overdue, 2 today or this week, 3 later) and a few done.

---

## 10. Commands

Root `package.json` with `frontend` as a workspace:

- `npm run dev`: runs `uv run uvicorn` for the backend and Vite for the frontend together (via `concurrently`), then prints the URL `http://localhost:5173`.
- `npm run seed`: deletes the database and recreates it with sample data (`uv run python -m accountable.seed`).
- `npm test`: backend pytest, frontend Vitest, then Playwright; fails if any fails.

`docs/STATUS.md` will say how to install (`npm install`, then `uv sync`) and run. The end-to-end tests use the installed Google Chrome, so no Playwright browser download is needed.

---

## 11. Testing

- **Backend (pytest)**, against a temporary database: every business rule in section 3, validation messages, delete impact counts and outcomes, timelines, dashboard figures against hand-worked sample data, board moves and renumbering.
- **Frontend (Vitest + Testing Library)**: money and date formatting, late logic, form validation, table search and sort, stage metadata.
- **End to end (Playwright with the installed Chrome, `channel: 'chrome'`)**: starts its own backend on a separate port with its own database, seeded fresh. Covers success criteria 1–9: land on the dashboard; add, search, sort, edit, delete in each table; contact status filter; drag a card between and within columns and check it after a reload; add a deal in a column; log an activity with a follow-up and see it on the dashboard and timelines; mark a deal Won and check the close date, contact status and dashboard; delete with linked records; required-field errors; keyboard-only path through a form and a board move; no console errors on any screen.

Success criterion 10 (someone using it end to end in a real browser and checking each screen by eye) is done by hand before the MVP is called done.

---

## 12. Performance

Tens of records, so every list loads in full in one request and sorts and searches in the browser. Target: any screen ready under 300 ms after load on a normal laptop, board drops and figure updates immediate (optimistic).
