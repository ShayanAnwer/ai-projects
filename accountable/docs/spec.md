# Spec: Accountable

This spec describes the whole of Accountable as it stands today: what it does, the rules it follows and how it looks. It is the authority on what the product does. Anything the code does that this spec doesn't describe is either a gap in the spec or code that shouldn't be there.

Every change brings this spec up to date as part of the change, so it always matches the product that's built. Why a change was made and how it was built live in that change's own folder, `docs/changes/<branch name>/`.

The product follows `docs/TECH_STACK.md` and the brand guidelines (`.claude/skills/brand`).

---

## 1. Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## 2. Product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections (Dashboard, Organizations, Contacts, Deals, Pipeline) over four kinds of record (organization, contact, deal, activity), with a page for each record, a timeline of activity, follow-ups, and realistic sample data.

### Users and scale

- One salesperson, using Accountable on their own computer every day. The rest of the sales team may join later.
- A small book of business: tens of organizations, contacts and deals, not thousands. No other systems are involved.

### Product-wide rules

- Runs locally with one documented command (`npm run dev`) on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it is still there after a browser refresh and after a restart.
- One documented command (`npm run seed`) resets the data to the sample data.
- Every screen and action responds in well under a second on a normal laptop.
- Basic accessibility: everything works from the keyboard, focus is visible, form fields have labels and colour contrast meets WCAG 2.1 AA.
- Helpful empty and error states: a clear message when a list is empty, when a search finds nothing, when a record doesn't exist or when the backend can't be reached.

### Not in the product

Sign-in, user accounts or several users; a record of who did what; access from other computers; dark mode or phone layouts; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

Target screen: laptop and desktop, 1280 px wide and up; usable down to 1024 px. Light mode only.

---

## 3. Data model

SQLite file at `backend/data/accountable.db` by default, overridable with the `ACCOUNTABLE_DB_PATH` environment variable. Tables are defined with SQLAlchemy Core. All ids are integer primary keys. Every table has `created_at` and `updated_at` (UTC timestamps). Foreign keys are enforced (`PRAGMA foreign_keys=ON`).

### organizations

A company we do business with. It has many contacts and many deals.

| Column | Type | Rules |
|---|---|---|
| name | text | required, trimmed, 1–200 chars |
| website | text | optional; if given, must look like a URL (scheme added if missing) |
| industry | text | optional, free text with suggestions from existing values |
| notes | text | optional |

### contacts

A person we deal with. A lead is a contact with the lead status; there is no separate list of leads.

| Column | Type | Rules |
|---|---|---|
| name | text | required |
| email | text | optional; if given, a valid email address |
| phone | text | optional, free text |
| job_title | text | optional |
| organization_id | int, nullable | FK → organizations, `ON DELETE SET NULL` |
| status | enum `lead` · `qualified` · `customer` | required, default `lead` |

### deals

A potential sale.

| Column | Type | Rules |
|---|---|---|
| name | text | required |
| organization_id | int, nullable in the database | FK, `ON DELETE SET NULL`; required by the API on create and update (see [Deals with no organization](#deals-with-no-organization)) |
| contact_id | int, nullable | main contact, optional, FK, `ON DELETE SET NULL` |
| stage | enum `new` · `qualified` · `proposal` · `negotiation` · `won` · `lost` | required |
| value | integer cents | required, ≥ 0; shown in US dollars |
| probability | int 0–100 | probability of close; defaults to the stage's usual probability |
| close_date | date, nullable | expected close date; the actual one once Won or Lost |
| position | int | order within its stage column on the board |

Usual probabilities: New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0. The stages are fixed.

Derived, not stored:
- **open**: stage is not Won or Lost.
- **late**: open and `close_date < today`.
- **expected revenue**: `value × probability / 100`.

### activities

Something that happened, or needs to happen, with a contact or deal.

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

**Stage-change entries** are activities of type `stage_change`. They show in timelines and recent activity, cannot be edited or deleted by hand (the API answers 409), cannot be chosen in the activity form, and are deleted with their deal.

### Required fields

Everything not listed is optional.

- Organization: name.
- Contact: name. If an email is given, it must be a valid email address.
- Deal: name, organization, stage and value.
- Activity: type, description and date.

### Dates and "today"

"Today" is the local date of the computer running Accountable. Close dates and follow-up dates are plain dates. An activity's `occurred_at` is a local date and time, to the second, defaulting to now, so a timeline has a stable newest-first order. The `ACCOUNTABLE_TODAY` environment variable (YYYY-MM-DD) fixes "today" for tests; the time of day stays real.

---

## 4. Business rules

All of these live in the backend, in `services.py`, so the API and the tests share them. Nothing changes by itself beyond what is listed here.

1. **Stage change** (from the board, the deal form, the deal page or the API), when the stage actually differs, all in one transaction:
   - Probability becomes the new stage's usual one. In the deal form, changing the stage fills in that stage's usual probability; if the user then changes the probability before saving, their value is kept. On the board, a move always takes the new stage's probability. A probability set by hand is otherwise kept until the stage changes.
   - A `stage_change` activity is added to the deal: "Moved from Proposal to Negotiation".
   - To **Won** or **Lost**: `close_date` becomes today, the actual close date, so its revenue counts in the right month.
   - To **Won**: if there is a main contact, its status becomes `customer`.
   - Out of **Won** or **Lost** back to an open stage: the close date is kept (the user can edit it), the deal takes the new stage's probability, and the contact stays a customer.
2. **New deal** gets the usual probability of its stage unless one is given, and is placed at the top of its column unless a position is given.
3. **Board move**: `POST /api/deals/{id}/move {stage, index}` puts the deal at `index` in the target column and renumbers that column (and the source column) 0..n−1 in one transaction.
4. **Deletes**:
   - Organization: its contacts and deals stay, with no organization.
   - Contact: its own activities are deleted; its deals stay, with no main contact.
   - Deal: its activities are deleted.
5. **Delete preview**: `GET /api/{kind}/{id}/delete-impact` returns the counts the confirm dialog shows.
6. **Timelines**, newest first by `occurred_at`:
   - Deal: its activities.
   - Contact: its activities, plus the activities of deals where it is the main contact. This is worked out when read: if a deal's main contact changes, its activities move to the new contact's timeline; if the deal loses its main contact, they show only on the deal.
   - Organization: activities of all its contacts and all its deals, without repeats.
7. **Follow-ups**: an activity with a `follow_up_date` and `done = false` is an open task. Overdue when the date is before today.

### Deals with no organization

The organization is required whenever a deal is created or saved from a form. A deal left without one by deleting its organization is still shown everywhere, marked "No organization", and its edit form will not save until an organization is chosen. Moving it on the pipeline still works.

---

## 5. API

FastAPI under `/api`, JSON. Money goes over the wire as integer cents (`value_cents`); the frontend formats it. Dates are ISO strings. Validation errors return 422 with `{field, message}` per problem, in plain words ("Enter a valid email address"), so forms can show them next to the field. A missing record returns 404.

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
| `POST /api/activities`, `GET/PUT/DELETE /api/activities/{id}` | log, read, edit, delete (not `stage_change`: 409) |
| `GET /api/activities/follow-ups` | every open follow-up |
| `PATCH /api/activities/{id}/done` | mark a follow-up done or not done |
| `GET /api/{kind}/{id}/delete-impact` | counts for the confirm dialog |
| `GET /api/dashboard` | every dashboard figure in one response |
| `GET /api/meta` | stages with usual probabilities, statuses, activity types, industries in use, record counts for the sidebar, and the overdue follow-ups' count and oldest date |
| `POST /api/test/reseed` | test mode only (`ACCOUNTABLE_TEST_MODE=1`), otherwise 404; puts the sample data back for the end-to-end tests. Not in the OpenAPI schema. |

Lists return everything (no paging). Search and sort happen in the browser.

---

## 6. Screens

### Shell

The design follows mockup B, "Focus" (`docs/mockups/b-focus.html` and `.png`). Where this section and the mockup differ, this section wins.

- Left sidebar, a white rounded panel floating on the `#F0F4F5` page with a 16 px gap around it, filling the window's height and fixed in place: the Accountable wordmark at the top (Instrument Sans, semibold, Midnight, with a round Sea Green mark), then Dashboard, Organizations, Contacts, Deals, Pipeline, each with an icon (Lucide). Organizations, Contacts and Deals show their record count in a small Mono pill. The current section has a Sea Green tint pill behind it and bold text. At the bottom, a small note on the page background when follow-ups are overdue ("3 follow-ups overdue. The oldest is from 2 Dec."), linking to the dashboard's follow-ups; hidden when none are.
- Content area with a small uppercase eyebrow line above the page title (the date on the dashboard, a count elsewhere: "15 open deals"), and the page's action buttons on the right ("New deal").
- If `/api/health` fails, a Raspberry-dark banner across the content: "Can't reach the Accountable server. Check that it's running, then try again." with a Retry button. Each screen shows the same message in place of its data when its request fails.
- An address that matches no screen shows "Page not found" with "There's nothing at this address." and a link to the dashboard. A record page for a record that doesn't exist says so.

### Dashboard

The landing page: how sales are going at a glance. A grid of white rounded panels (14 px radius on this screen). Header buttons: "Log activity" (secondary) and "New deal" (primary). Logging from the dashboard opens the activity form with a searchable "For" combobox listing contacts and deals; from a record page that field is filled in and fixed.

1. **Revenue hero** (two thirds wide): on the left, "Revenue won this month" with the figure very large in JetBrains Mono ("$48,500"), "USD · 2 deals won" under it, a Sea Green tint pill with the change against last month ("+28% on November"), and the greeting line in Instrument Serif italic. On the right, the **revenue won by month** line chart: last 12 months including the current one, a 3 px Sea Green line of straight segments (no smoothing, so it never swings past the real figures) with a soft area under it (the one gradient on the page), gridlines at round figures, a larger dot on the current month's point and its label above and to the left, lifted clear of any higher point.
2. **Three figure tiles** stacked beside the hero: Open pipeline (value, "15 open deals"), Expected revenue (open deals, value × probability, change on last month), Deals won this month (count, change on last month). Each figure in JetBrains Mono with a small "USD" after money; each tile has a rounded icon square tinted in Cerulean, Marigold or Sea Green with the matching dark icon.
3. **Open pipeline by stage** (full width): one block per open stage, filled in its stage colour, side by side, each block's width proportional to its value. Each block shows the stage name, deal count, value (Mono, large) and "expected · usual probability" ("$29,625 expected · 25%"). The Qualified block uses dark Cerulean (`#0B6A8A`) with white text; the others have Midnight text. Under the blocks: open deals count, total value and expected revenue on the left, and on the right the late deals' count and value in Raspberry dark ("3 late deals worth $78,000 USD"). Clicking a block opens the Pipeline.
4. **Sales funnel**: vertical columns, New to Won, each one's height the value that reached that stage, in its stage colour, with the value above. A deal counts towards every stage up to the furthest open stage it has ever been in, worked out from its stage-change history (a deal created at Proposal counts as having passed New and Qualified); this includes deals now Lost. Won deals count in every stage plus Won. Between columns a faint band in the next stage's colour joins them, with the conversion from the stage before under it ("77%").
5. **Deals won and lost by month**: bars above and below a line, last 12 months including the current one, rounded at both ends, no "0" label at the baseline. Won goes up in Sea Green, Lost goes down in neutral grey-blue.
6. **Follow-ups**: every open follow-up, in a segmented control with Overdue · Today · Next 7 days · Later and a count on each; Overdue's count is a Raspberry pill. It opens on Overdue when there are any, otherwise on the first group that has some. Each row: a done checkbox, the description, the type ("Call for", "Email for") with the contact or deal as a link, and the date. Overdue rows add a clock icon and "5 days late" in Raspberry dark. Ticking shows a 5-second "Marked done. Undo" toast. Each group says when it is empty: "Nothing overdue."
7. **Recent activity**: the last 15 activities across everything, stage changes included, as a vertical timeline with a type chip per entry (stage changes in a Sea Green tint), the record as a link and a relative time ("2 hours ago").

Layout from top: hero and tiles; pipeline by stage; funnel (5 columns of 12) and won/lost (7); follow-ups (7) and recent activity (5).

Charts: Recharts. Tooltips show full figures with USD. Each chart has a visually hidden table of its data for screen readers, and charts take no keyboard focus.

### Tables (Organizations, Contacts, Deals)

Built with TanStack Table. Shared parts:

- A toolbar with a search box (filters all text columns as you type, case-insensitive), any filters, and the "New …" button.
- Sortable column headings (click toggles ascending, descending; `aria-sort` set). A sort arrow shows on the sorted column. Tables sort by their own columns; a deal's board position is not used here.
- The row name links to the record page. Each row ends with Edit and Delete icon buttons, each with a label for screen readers.
- Empty states: "No organizations yet. Add your first one." with the add button; for a search with no results: "No contacts match "acme"." with a Clear search link.
- Row count under the table: "25 deals".

Columns:

- **Organizations**: Name, Industry, Website, Contacts, Open deals, Open pipeline (USD).
- **Contacts**: Name, Organization, Job title, Email, Phone, Status (badge). Filter: segmented control All · Lead · Qualified · Customer, with counts.
- **Deals**: Name, Organization, Main contact, Stage (badge), Value, Probability, Expected, Close date. Filter: All · Open · Won · Lost. A late deal shows a Raspberry "Late" badge with a clock icon above its close date, and the date in Raspberry dark. Numbers are right-aligned in JetBrains Mono. The table fits at 1440 px.

### Record pages

Two columns: details on the left (about one third), timeline on the right.

- **Organization**: details panel (name, industry, website link, notes) with Edit and Delete; panels listing its contacts and its deals (with "Add contact" and "Add deal" pre-filled with this organization); timeline of all its activity.
- **Contact**: details (status badge, organization link, job title, email as `mailto:`, phone); deals where they are the main contact; timeline; "Log activity" button.
- **Deal**: details (stage badge with a stage dropdown to change it, value, probability, expected revenue, close date with Late badge, organization and contact links, or "No organization"); timeline; "Log activity" button.

**Timeline**: a vertical list, newest first. Each entry: type icon in a small round chip (note, call, email, stage change), description, the time, and where it was logged when it is not this record ("on deal Acme renewal"). Follow-ups show their date and a done checkbox, overdue ones in Raspberry dark. Note, call and email entries have Edit and Delete in a small menu. Empty: "Nothing logged yet."

### Pipeline

- Six columns, one per stage, scrolling sideways if the window is narrow. Each column's background is its stage colour at a light tint. Won and Lost columns are narrower (about 156 px) with compact cards: name, value (short form, "$18k") and close date.
- Page header: open deals' total value and expected revenue (USD) next to "New deal".
- Toolbar: a search box that dims cards whose name, organization or contact does not match, and a segmented control All deals · Late only. Neither changes the column figures.
- Column header: stage name with its colour dot and a count pill, total value (Mono, large), expected revenue under it (Won and Lost show only the total), and a thin bar showing the column's share of the open pipeline. Figures update as soon as a card is dropped (optimistic update, rolled back with an error toast if the save fails).
- Card: value (Mono) at the top with contact initials, or the Raspberry "Late" badge if late; then deal name and organization; a thin bar filled to the probability in the stage colour; then the probability and close date (Raspberry dark when late). Clicking opens the deal. Cards are named for screen readers from their visible text.
- Drag and drop with dnd-kit (`@dnd-kit/core` + `@dnd-kit/sortable`): drop anywhere in any column, including an empty one and reordering within one; the card stays where it was dropped, also after a refresh. Keyboard: focus a card, Space to pick up, Up and Down to move within the column, Left and Right to move to the next column, Space to drop, Escape to cancel, with screen-reader announcements of where the card will land ("Moved Acme renewal to Negotiation, position 2 of 4").
- An "Add deal" row at the top of each open-stage column opens the new deal form with that stage set; the deal appears at the top of that column.

### Forms and dialogs

- Forms open in a right-hand side panel (Radix Dialog as a sheet) so the page stays in view, with focus on their first field. Built with React Hook Form + Zod, mirroring the backend rules; server errors are mapped to the same fields.
- Every field has a visible label. Required ones are marked "Required" in the label text, not with colour alone.
- On a failed save, each bad field shows a message under it in Raspberry dark with an icon, and focus moves to the first bad field in on-screen order, whether the browser's own checks or the server found it.
- Selects for organization and contact are searchable comboboxes. In the deal form, the contact list is filtered to the chosen organization's contacts first, with an option to show all.
- Value field takes dollars with a `$` prefix and "USD" suffix; stored as cents.
- **Delete confirm** (Radix AlertDialog): title "Delete Northwind Traders?", body from delete-impact, for example "Its 3 contacts and 2 deals will be kept, with no organization. This can't be undone." Buttons: Cancel (focused by default), Delete (Raspberry dark, white text).
- Toasts (Sonner) confirm saves and deletes: "Deal saved.", "Activity deleted."

### Keyboard and focus

All actions reachable by keyboard. Visible focus ring: 2 px Cerulean-dark outline with a 2 px offset. Dialogs trap focus and return it to the button that opened them. A "Skip to content" link. Tab order follows reading order.

---

## 7. Visual design

The brand guidelines take priority over any general design guidance.

### Type

- Instrument Sans for headings and body. Page titles 28/36 semibold; panel titles 16/24 semibold; body 14/20; table text 14/20; small labels 12/16 medium, letter-spaced, Midnight at 70%. Chart axis text 11 px.
- Instrument Serif for the occasional accent only: the dashboard greeting line ("Good morning. Here's how sales are going.") in italic.
- JetBrains Mono for money, percentages, counts, dates in tables and ids, with tabular figures.
- Fonts are bundled with the app via `@fontsource/instrument-sans`, `@fontsource/instrument-serif` and `@fontsource/jetbrains-mono`, so they work offline.

### Colour tokens

The brand colours fill large areas, chart marks, dots and badges with Midnight text. White text on Cerulean or Raspberry, and Sea Green or Marigold text on white, fall below 4.5:1, so small text and white-text buttons use the darker shades below, which all pass.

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
| `--cerulean-dark` | `#0B6A8A` | links, focus ring, white-text info buttons, the Qualified block |
| `--raspberry` | `#EF476F` | late, overdue, alert fills and dots |
| `--raspberry-dark` | `#C0244B` | alert text, error messages, Delete button |
| `--sea-mist` | `#CDD8DB` | New stage, neutral fills, dividers inside panels |
| `--neutral` | `#7D9AA4` | Lost stage, Lost bars |

Badges use the fill colour at about 20% on white with the matching dark text (Midnight for Marigold and Coral), so they pass AA.

### Stage colours

| Stage | Colour |
|---|---|
| New | Sea Mist (neutral) |
| Qualified | Cerulean |
| Proposal | Marigold |
| Negotiation | Coral |
| Won | Sea Green |
| Lost | neutral grey-blue |

Raspberry is kept for alerts (late deals, overdue follow-ups) and deletes only. Charts with two or three series follow the brand order: Sea Green, Marigold, Coral, then Cerulean, then Raspberry.

### Surfaces and shape

- Panels: white, 12 px radius, no outline, a very soft shadow (`0 1px 2px rgb(7 59 76 / 6%)`). No single-edge borders, no rule across the top of the page.
- Cards on the board: white, 10 px radius, lift a little on hover and while dragging.
- Buttons: primary Sea Green with Midnight text; secondary white with Midnight text on the page background; destructive Raspberry dark with white text. 8 px radius, 36 px tall.
- 8 px spacing grid. Gradients only on the revenue line chart's area.

### Words

Plain and short. "New deal", "Log activity", "Mark done". No exclamation marks. Money always with its currency: figures in tables and cards under headings or labels that say USD, and in full text as "$12,500 USD". Dates as "12 Dec 2026"; relative times in timelines ("Yesterday, 14:30").

---

## 8. Frontend structure

`frontend/` (Vite + React + TypeScript):

- `src/api/` typed fetch client and TanStack Query hooks; mutations invalidate the lists, record pages, follow-ups and dashboard they affect, so every screen reflects a change at once. The board move is optimistic with rollback.
- `src/routes/` React Router: `/` dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`, and a not-found page for anything else.
- `src/components/` shell, DataTable, forms, timeline, badges, dialogs, charts, board.
- `src/lib/` money and date formatting, stage metadata (labels, colours, probabilities, mirroring `backend/accountable/stages.py`), deal helpers (open, late, expected), validation.
- `src/styles/` tokens as CSS custom properties; CSS Modules for components.

Libraries: React Router, TanStack Query, TanStack Table, Recharts, dnd-kit, React Hook Form, Zod, Radix UI primitives, Sonner, Lucide icons, date-fns, @fontsource.

The Vite dev server on port 5173 proxies `/api` to the backend on 8000. `VITE_PORT` and `VITE_API_PORT` change those ports.

---

## 9. Backend structure

`backend/accountable/`:

- `config.py` settings from the environment (`ACCOUNTABLE_DB_PATH`, `ACCOUNTABLE_TODAY`, `ACCOUNTABLE_TEST_MODE`, `ACCOUNTABLE_RESEED_ON_START`) and `today()` / `now()`.
- `db.py` engine, metadata and tables; creates the schema and seeds when the database file is new.
- `stages.py` stages, labels, order, usual probabilities, statuses, activity types.
- `schemas.py` Pydantic models for requests and responses, with the plain-words validation messages.
- `errors.py` turns validation and service errors into 422, 404 and 409 responses.
- `services.py` the business rules in section 4, list figures, timelines and dashboard figures.
- `routes/` one router per resource, plus dashboard and meta.
- `seed.py` sample data, run on a new database and by `npm run seed`.
- `main.py` the FastAPI app; reseeds on start when `ACCOUNTABLE_RESEED_ON_START=1`.

Dependencies via `uv add`: fastapi, uvicorn, sqlalchemy, pydantic, email-validator; dev: pytest, httpx.

---

## 10. Sample data

Realistic, so every screen looks alive the first time Accountable starts. Generated in code, dates relative to the day it runs so they always look current, fixed random seed so it is the same every time.

- 10 organizations across software, manufacturing, healthcare, retail, logistics, finance, education, hospitality and construction, most with websites and some with notes.
- 25 contacts: about 9 leads, 7 qualified, 9 customers, at most organizations, 2 with no organization.
- 25 deals: about 4 New, 4 Qualified, 4 Proposal, 3 Negotiation, 6 Won (spread over the last 6 months), 4 Lost. Open deals have close dates in the next 3 months, and 3 of them are late. Values from $3,000 to $120,000. Each has stage-change history that leads to its current stage.
- About 50 activities: notes, calls and emails on contacts and deals over the last 3 months, plus the stage changes; 8 open follow-ups (3 overdue, 2 today or this week, 3 later) and a few done.

---

## 11. Commands

Root `package.json` with `frontend` as a workspace and `"engines": {"node": ">=24"}`:

- `npm run dev`: runs the backend (`uv run uvicorn`, port 8000) and the Vite frontend (port 5173) together via `concurrently`. The app is at `http://localhost:5173`.
- `npm run seed`: deletes the database and recreates it with sample data (`uv run python -m accountable.seed`).
- `npm test`: backend pytest, frontend Vitest, then Playwright; stops at the first suite that fails and exits non-zero. `npm run test:backend`, `test:frontend` and `test:e2e` run one suite.

`docs/STATUS.md` says how to install (`npm install`, then `uv sync`) and run.

---

## 12. Testing

- **Backend (pytest)**, against a temporary database with a fixed "today": every business rule in section 4, validation messages, delete impact counts and outcomes, timelines, dashboard figures against hand-worked data, board moves and renumbering, the sample data.
- **Frontend (Vitest + Testing Library)**: money and date formatting, late logic, stage metadata, form validation and focus, probability on stage change, server 422s on the field, table search and sort, the delete dialog, board figures, chart data, and query invalidation for each change.
- **End to end (Playwright with the installed Chrome, `channel: 'chrome'`)**: starts its own backend on port 8100 with a temporary database, reseeded fresh for every test, "today" fixed to 10 Dec 2026, and a production build of the frontend served by `vite preview` on port 5174, so it can run alongside `npm run dev` and never touches real data. Any console error or page error fails the test. Covers: landing on the dashboard; add, search, sort, edit and delete in each table; the contact status filter; dragging a card between columns, within a column and into an empty one, and checking it after a reload; adding a deal in a column; logging an activity with a follow-up and seeing it on the dashboard and timelines; marking a deal Won and checking the close date, contact status and dashboard; deletes with linked records; required-field errors; persistence across a backend restart and `npm run seed`; a keyboard-only path through a form and a board move; empty lists, missing records and an unreachable backend; an axe (WCAG 2.1 AA) check of every screen, a form with errors and a delete dialog.

Passing tests is necessary but not enough: before a change is called done, someone uses what it touches end to end in a real browser, the way a salesperson would, checks each screen by eye and sees no errors in the console.

---

## 13. Performance

Tens of records, so every list loads in full in one request and sorts and searches in the browser. Target: any screen ready under 300 ms after load on a normal laptop; board drops and figure updates immediate (optimistic).
