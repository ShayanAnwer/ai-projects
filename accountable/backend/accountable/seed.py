"""Sample data (spec section 9), with dates relative to today.

The same date always gives the same data. Run `python -m accountable.seed`
(or `npm run seed`) to wipe the database and start again from the sample data.
"""

from __future__ import annotations

import random
from datetime import date, datetime, time, timedelta

from sqlalchemy import insert
from sqlalchemy.engine import Connection

from . import config
from .db import activities, contacts, deals, organizations
from .stages import CLOSED_STAGES, OPEN_STAGES, label, usual_probability

# name, industry, website, notes
ORGANIZATIONS = [
    (
        "Northwind Traders",
        "Retail",
        "https://northwindtraders.com",
        "Family-owned chain of 14 home goods stores. Buys in spring and autumn.",
    ),
    (
        "Helix Robotics",
        "Manufacturing",
        "https://helixrobotics.io",
        "Makes pick-and-place arms. Expanding to a second plant next year.",
    ),
    ("Brightpath Health", "Healthcare", "https://brightpathhealth.org", None),
    (
        "Cobalt Logistics",
        "Logistics",
        "https://cobaltlogistics.com",
        "Regional freight, 120 trucks. Decisions go through the operations director.",
    ),
    ("Fernhill Capital", "Finance", "https://fernhill.capital", None),
    ("Lumen Learning Co", "Education", "https://lumenlearning.co", "Runs evening courses for adults in three cities."),
    ("Harbor & Pine Hotels", "Hospitality", "https://harborandpine.com", None),
    (
        "Granite Ridge Builders",
        "Construction",
        "https://graniteridgebuilders.com",
        "Commercial fit-outs. Slow to pay but loyal.",
    ),
    ("Quartzline Software", "Software", "https://quartzline.dev", None),
    ("Saltmarsh Analytics", "Software", None, "Two founders, early stage. Price-sensitive."),
]

# name, email, phone, job title, organization index (None for no organization), status
CONTACTS = [
    ("Maria Alvarez", "maria.alvarez@northwindtraders.com", "+1 415 555 0132", "Head of Purchasing", 0, "customer"),
    ("Tom Becker", "tom.becker@northwindtraders.com", "+1 415 555 0178", "Store Operations Manager", 0, "lead"),
    ("Priya Nair", "priya.nair@helixrobotics.io", "+1 617 555 0101", "COO", 1, "customer"),
    ("Daniel Okafor", "d.okafor@helixrobotics.io", "+1 617 555 0144", "Plant Manager", 1, "qualified"),
    ("Sarah Lindqvist", "sarah.l@brightpathhealth.org", "+1 312 555 0190", "IT Director", 2, "customer"),
    ("James Whitfield", "jwhitfield@brightpathhealth.org", None, "Finance Manager", 2, "lead"),
    ("Kenji Watanabe", "kenji@cobaltlogistics.com", "+1 206 555 0123", "Operations Director", 3, "customer"),
    ("Aisha Rahman", "aisha.rahman@cobaltlogistics.com", "+1 206 555 0167", "Fleet Coordinator", 3, "qualified"),
    ("Oliver Grant", "ogrant@fernhill.capital", "+1 212 555 0155", "Partner", 4, "qualified"),
    ("Chloe Dubois", "chloe.dubois@fernhill.capital", "+1 212 555 0188", "Office Manager", 4, "lead"),
    ("Marcus Reid", "marcus@lumenlearning.co", "+1 503 555 0110", "Founder", 5, "customer"),
    ("Hannah Kowalski", "hannah.k@lumenlearning.co", None, "Programme Lead", 5, "lead"),
    ("Luis Moreno", "luis.moreno@harborandpine.com", "+1 305 555 0139", "General Manager", 6, "qualified"),
    ("Emily Carter", "emily.carter@harborandpine.com", "+1 305 555 0172", "Events Manager", 6, "lead"),
    ("Robert Hughes", "rhughes@graniteridgebuilders.com", "+1 720 555 0116", "Project Director", 7, "customer"),
    ("Nadia Petrova", "nadia@graniteridgebuilders.com", "+1 720 555 0150", "Procurement Lead", 7, "qualified"),
    ("Ethan Brooks", "ethan@quartzline.dev", "+1 512 555 0104", "CTO", 8, "customer"),
    ("Grace Liu", "grace.liu@quartzline.dev", "+1 512 555 0161", "Head of Customer Success", 8, "lead"),
    ("Samuel Adeyemi", "sam@saltmarsh.ai", "+1 646 555 0127", "Co-founder", 9, "qualified"),
    ("Zoe Martin", "zoe@saltmarsh.ai", None, "Co-founder", 9, "lead"),
    ("Isabel Fischer", "isabel.fischer@northwindtraders.com", "+1 415 555 0119", "Finance Director", 0, "customer"),
    ("Ahmed Hassan", "ahmed.hassan@cobaltlogistics.com", None, "IT Manager", 3, "lead"),
    ("Lucy Chen", "lucy.chen@brightpathhealth.org", "+1 312 555 0147", "Procurement Officer", 2, "qualified"),
    ("Ben Thompson", "ben.thompson@gmail.com", "+1 773 555 0181", "Independent consultant", None, "customer"),
    ("Freya Olsen", "freya.olsen@outlook.com", None, "Freelance designer", None, "lead"),
]

# name, organization index, contact index (or None), stage, value in dollars,
# close: days from today for open deals, or (months back, day) for closed ones,
# first stage the deal was created at, age in days at creation.
DEALS = [
    # New (4)
    ("Saltmarsh starter plan", 9, 18, "new", 6_000, 40, "new", 6),
    ("Harbor & Pine events package", 6, 13, "new", 14_000, 62, "new", 3),
    ("Brightpath clinic rollout", 2, 5, "new", 45_000, 85, "new", 10),
    ("Freya Olsen website", None, 24, "new", 3_000, 25, "new", 4),
    # Qualified (4)
    ("Lumen course platform", 5, 11, "qualified", 18_000, 34, "new", 30),
    ("Fernhill reporting suite", 4, 8, "qualified", 52_000, 70, "new", 41),
    ("Cobalt fleet tracking", 3, 7, "qualified", 38_500, -8, "new", 55),
    ("Northwind spring stock system", 0, 1, "qualified", 10_000, 48, "qualified", 12),
    # Proposal (4)
    ("Helix second plant", 1, 3, "proposal", 120_000, 55, "new", 72),
    ("Granite Ridge site tablets", 7, 15, "proposal", 24_000, -3, "new", 64),
    ("Quartzline support upgrade", 8, 17, "proposal", 16_500, 20, "proposal", 15),
    ("Harbor & Pine guest Wi-Fi", 6, 12, "proposal", 31_000, 43, "qualified", 38),
    # Negotiation (3)
    ("Brightpath data migration", 2, 22, "negotiation", 66_000, 12, "new", 90),
    ("Fernhill compliance audit", 4, 8, "negotiation", 40_000, -15, "qualified", 80),
    ("Cobalt warehouse scanners", 3, 21, "negotiation", 27_500, 28, "new", 60),
    # Won (6), over the last 6 months
    ("Northwind loyalty programme", 0, 0, "won", 32_000, (0, 3), "new", 75),
    ("Quartzline annual licence", 8, 16, "won", 16_500, (0, 1), "qualified", 40),
    ("Helix maintenance contract", 1, 2, "won", 37_800, (1, 18), "new", 95),
    ("Cobalt route planner", 3, 6, "won", 58_000, (2, 9), "new", 110),
    ("Lumen enrolment portal", 5, 10, "won", 21_000, (4, 22), "new", 80),
    ("Brightpath staff training", 2, 4, "won", 12_500, (5, 14), "proposal", 50),
    # Lost (4)
    ("Granite Ridge project software", 7, 14, "lost", 48_000, (0, 2), "new", 70),
    ("Harbor & Pine booking engine", 6, 12, "lost", 85_000, (1, 25), "qualified", 60),
    ("Saltmarsh data pipeline", 9, 18, "lost", 9_500, (3, 6), "new", 45),
    ("Ben Thompson consulting tools", None, 23, "lost", 4_200, (2, 20), "new", 30),
]

# Activities: (contact index or None, deal index or None, type, description,
# days ago, hour, follow-up days from today or None, done)
ACTIVITIES = [
    # The 8 open follow-ups: 3 overdue, 2 today or this week, 3 later.
    (None, 6, "call", "Call Aisha about the delayed fleet tracking budget", 12, 10, -5, False),
    (None, 9, "email", "Send Nadia the revised tablet quote", 9, 14, -3, False),
    (8, None, "call", "Check in with Oliver on the compliance audit scope", 16, 11, -1, False),
    (None, 12, "email", "Confirm migration dates with Lucy", 3, 9, 0, False),
    (13, None, "call", "Ask Emily which venues the events package covers", 2, 15, 4, False),
    (None, 8, "note", "Prepare pricing for the second plant, three options", 5, 16, 12, False),
    (19, None, "email", "Send Zoe the starter plan comparison", 1, 10, 18, False),
    (None, 4, "call", "Demo the course platform to Marcus and Hannah", 4, 13, 26, False),
    # Done follow-ups
    (None, 15, "email", "Sent the loyalty programme contract to Maria", 20, 9, -14, True),
    (2, None, "call", "Renewal call with Priya", 40, 11, -30, True),
    (None, 13, "call", "Walked Oliver through the audit plan", 30, 15, -20, True),
    (6, None, "email", "Sent Kenji the route planner invoice", 70, 10, -60, True),
]

NOTE_LINES = [
    "Met at the trade show. Interested in a pilot.",
    "Budget is approved for next quarter.",
    "Wants references from two similar customers.",
    "Prefers email over calls. Replies in the mornings.",
    "Decision needs sign-off from the finance team.",
    "Comparing us with two other suppliers.",
    "Happy with the current setup, open to add-ons.",
    "Asked for a breakdown of the setup costs.",
]
CALL_LINES = [
    "Intro call. Walked through their current process.",
    "Discussed timelines and who else needs to be involved.",
    "Follow-up call on pricing questions.",
    "Short call to confirm the next meeting.",
    "Talked through the proposal section by section.",
    "Call about onboarding and training needs.",
]
EMAIL_LINES = [
    "Sent the product overview and pricing sheet.",
    "Shared two case studies from similar companies.",
    "Sent the meeting notes and next steps.",
    "Replied to questions about data security.",
    "Sent the updated proposal.",
    "Confirmed the demo time.",
]


def _at(day: date, hour: int, minute: int = 0) -> datetime:
    """A local time on `day`. Anything dated today goes just after midnight, so it is
    never in the future and the same date always gives the same data."""
    if day >= config.today():
        return datetime.combine(config.today(), time(0, minute % 30))
    return datetime.combine(day, time(hour, minute))


def _closed_date(today: date, months_back: int, day: int) -> date:
    month = today.month - 1 - months_back
    year = today.year + month // 12
    month = month % 12 + 1
    if months_back == 0:
        return max(date(year, month, 1), min(today, date(year, month, min(day, 28))))
    return date(year, month, min(day, 28))


def _path(first: str, current: str, rng: random.Random) -> list[str]:
    """The stages a deal went through, from where it was created to where it is now."""
    if current in OPEN_STAGES:
        return OPEN_STAGES[OPEN_STAGES.index(first) : OPEN_STAGES.index(current) + 1]
    if current == "won":
        return OPEN_STAGES[OPEN_STAGES.index(first) :] + ["won"]
    # Lost: lost from somewhere between where it started and Negotiation.
    start = OPEN_STAGES.index(first)
    furthest = rng.randint(start, len(OPEN_STAGES) - 1)
    return OPEN_STAGES[start : furthest + 1] + ["lost"]


def seed(conn: Connection) -> None:
    """Fill an empty database with the sample data."""
    today = config.today()
    rng = random.Random(20261207)
    stamp = datetime.combine(today, time(8, 0)) - timedelta(days=120)

    org_ids = []
    for i, (name, industry, website, notes) in enumerate(ORGANIZATIONS):
        created = stamp + timedelta(days=i)
        org_ids.append(
            conn.execute(
                insert(organizations)
                .returning(organizations.c.id)
                .values(
                    name=name,
                    industry=industry,
                    website=website,
                    notes=notes,
                    created_at=created,
                    updated_at=created,
                )
            ).scalar_one()
        )

    contact_ids = []
    for i, (name, email, phone, job_title, org, status) in enumerate(CONTACTS):
        created = stamp + timedelta(days=2 + i)
        contact_ids.append(
            conn.execute(
                insert(contacts)
                .returning(contacts.c.id)
                .values(
                    name=name,
                    email=email,
                    phone=phone,
                    job_title=job_title,
                    organization_id=org_ids[org] if org is not None else None,
                    status=status,
                    created_at=created,
                    updated_at=created,
                )
            ).scalar_one()
        )

    deal_ids = []
    positions: dict[str, int] = {}
    for name, org, contact, stage, dollars, close, first, age in DEALS:
        if isinstance(close, tuple):
            close_date = _closed_date(today, *close)
            created_day = close_date - timedelta(days=age)
        else:
            close_date = today + timedelta(days=close)
            created_day = today - timedelta(days=age)
        path = _path(first, stage, rng)
        created_at = _at(created_day, 9 + rng.randint(0, 7), rng.choice([0, 15, 30, 45]))
        probability = usual_probability(stage)
        position = positions.get(stage, 0)
        positions[stage] = position + 1
        deal_id = conn.execute(
            insert(deals)
            .returning(deals.c.id)
            .values(
                name=name,
                organization_id=org_ids[org] if org is not None else None,
                contact_id=contact_ids[contact] if contact is not None else None,
                stage=stage,
                value_cents=dollars * 100,
                probability=probability,
                close_date=close_date,
                position=position,
                created_at=created_at,
                updated_at=created_at,
            )
        ).scalar_one()
        deal_ids.append(deal_id)

        # Stage-change history, spread between creation and now (or the close date).
        end_day = close_date if stage in CLOSED_STAGES else today - timedelta(days=1)
        steps = len(path) - 1
        span = max((end_day - created_day).days, steps)
        for step in range(steps):
            if stage in CLOSED_STAGES and step == steps - 1:
                day = close_date
            else:
                day = created_day + timedelta(days=round(span * (step + 1) / (steps + 1)))
            conn.execute(
                insert(activities).values(
                    type="stage_change",
                    deal_id=deal_id,
                    description=f"Moved from {label(path[step])} to {label(path[step + 1])}",
                    occurred_at=_at(day, 10 + step, 5),
                    from_stage=path[step],
                    to_stage=path[step + 1],
                    done=False,
                    created_at=created_at,
                    updated_at=created_at,
                )
            )

    def add_activity(contact, deal, kind, description, days_ago, hour, follow_up, done):
        day = today - timedelta(days=days_ago)
        occurred = _at(day, hour, rng.choice([0, 10, 20, 30, 40, 50]))
        conn.execute(
            insert(activities).values(
                type=kind,
                contact_id=contact_ids[contact] if contact is not None else None,
                deal_id=deal_ids[deal] if deal is not None else None,
                description=description,
                occurred_at=occurred,
                follow_up_date=today + timedelta(days=follow_up) if follow_up is not None else None,
                done=done,
                created_at=occurred,
                updated_at=occurred,
            )
        )

    for entry in ACTIVITIES:
        add_activity(*entry)

    # Everyday notes, calls and emails over the last 3 months: about 38 more.
    lines = {"note": NOTE_LINES, "call": CALL_LINES, "email": EMAIL_LINES}
    for i in range(38):
        kind = ("note", "call", "email")[i % 3]
        on_deal = i % 2 == 0
        contact = None if on_deal else i % len(CONTACTS)
        deal = (i * 7) % len(DEALS) if on_deal else None
        add_activity(contact, deal, kind, rng.choice(lines[kind]), rng.randint(1, 90), rng.randint(8, 17), None, False)


def main() -> None:
    from .db import reset_db

    reset_db()
    print(f"Sample data loaded into {config.db_path()}")


if __name__ == "__main__":
    main()
