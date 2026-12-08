"""Every business rule (spec section 3), shared by the API and the tests.

Each function takes an open Connection inside a transaction; the caller commits.
Data passed in has already been shaped by `schemas.py`; these functions check
the rules that need the database (records that exist, stage side effects).
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import delete, func, insert, or_, select, update
from sqlalchemy.engine import Connection

from . import config
from .db import activities, contacts, deals, organizations
from .errors import Conflict, Invalid, NotFound
from .stages import (
    CLOSED_STAGES,
    FUNNEL_STAGES,
    OPEN_STAGES,
    STAGE_KEYS,
    USER_ACTIVITY_TYPES,
    is_open,
    label,
    order,
    usual_probability,
)

# --------------------------------------------------------------------------
# Small helpers
# --------------------------------------------------------------------------


def _get(conn: Connection, table, record_id: int, kind: str) -> dict:
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise NotFound(kind)
    return dict(row)


def _exists(conn: Connection, table, record_id: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is not None


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is not None and not _exists(conn, organizations, organization_id):
        raise Invalid("organization_id", "That organization no longer exists. Choose another.")


def _check_contact(conn: Connection, contact_id: int | None) -> None:
    if contact_id is not None and not _exists(conn, contacts, contact_id):
        raise Invalid("contact_id", "That contact no longer exists. Choose another.")


def is_late(stage: str, close_date: date | None, today: date | None = None) -> bool:
    """Open, and its expected close date is before today. Due today is not late."""
    today = today or config.today()
    return is_open(stage) and close_date is not None and close_date < today


def expected_cents(value_cents: int, probability: int) -> int:
    """Value × probability, rounded half up to the cent (as the browser does)."""
    return (value_cents * probability + 50) // 100


# --------------------------------------------------------------------------
# Organizations
# --------------------------------------------------------------------------


def _organization_figures(conn: Connection) -> dict[int, dict]:
    figures: dict[int, dict] = {}

    def entry(org_id: int) -> dict:
        return figures.setdefault(
            org_id,
            {"contact_count": 0, "deal_count": 0, "open_deal_count": 0, "open_pipeline_cents": 0},
        )

    for org_id, n in conn.execute(
        select(contacts.c.organization_id, func.count())
        .where(contacts.c.organization_id.is_not(None))
        .group_by(contacts.c.organization_id)
    ):
        entry(org_id)["contact_count"] = n
    for row in conn.execute(
        select(deals.c.organization_id, deals.c.stage, deals.c.value_cents).where(
            deals.c.organization_id.is_not(None)
        )
    ):
        e = entry(row.organization_id)
        e["deal_count"] += 1
        if is_open(row.stage):
            e["open_deal_count"] += 1
            e["open_pipeline_cents"] += row.value_cents
    return figures


_EMPTY_ORG_FIGURES = {"contact_count": 0, "deal_count": 0, "open_deal_count": 0, "open_pipeline_cents": 0}


def list_organizations(conn: Connection) -> list[dict]:
    figures = _organization_figures(conn)
    rows = conn.execute(select(organizations).order_by(func.lower(organizations.c.name))).mappings()
    return [{**row, **figures.get(row["id"], _EMPTY_ORG_FIGURES)} for row in rows]


def get_organization(conn: Connection, organization_id: int) -> dict:
    row = _get(conn, organizations, organization_id, "Organization")
    return {**row, **_organization_figures(conn).get(organization_id, _EMPTY_ORG_FIGURES)}


def create_organization(conn: Connection, data: dict) -> int:
    return conn.execute(insert(organizations).values(**data)).inserted_primary_key[0]


def update_organization(conn: Connection, organization_id: int, data: dict) -> None:
    _get(conn, organizations, organization_id, "Organization")
    conn.execute(update(organizations).where(organizations.c.id == organization_id).values(**data))


def organization_delete_impact(conn: Connection, organization_id: int) -> dict:
    _get(conn, organizations, organization_id, "Organization")
    n_contacts = conn.scalar(
        select(func.count()).select_from(contacts).where(contacts.c.organization_id == organization_id)
    )
    n_deals = conn.scalar(
        select(func.count()).select_from(deals).where(deals.c.organization_id == organization_id)
    )
    return {"contacts": n_contacts, "deals": n_deals}


def delete_organization(conn: Connection, organization_id: int) -> None:
    """Its contacts and deals stay, with no organization (ON DELETE SET NULL)."""
    _get(conn, organizations, organization_id, "Organization")
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))


def industries(conn: Connection) -> list[str]:
    rows = conn.execute(
        select(organizations.c.industry)
        .where(organizations.c.industry.is_not(None), organizations.c.industry != "")
        .distinct()
    ).scalars()
    return sorted(set(rows), key=str.lower)


# --------------------------------------------------------------------------
# Contacts
# --------------------------------------------------------------------------


def _contact_select():
    deal_counts = (
        select(deals.c.contact_id, func.count().label("deal_count"))
        .where(deals.c.contact_id.is_not(None))
        .group_by(deals.c.contact_id)
        .subquery()
    )
    return (
        select(
            contacts,
            organizations.c.name.label("organization_name"),
            func.coalesce(deal_counts.c.deal_count, 0).label("deal_count"),
        )
        .select_from(
            contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id).outerjoin(
                deal_counts, deal_counts.c.contact_id == contacts.c.id
            )
        )
    )


def list_contacts(conn: Connection) -> list[dict]:
    rows = conn.execute(_contact_select().order_by(func.lower(contacts.c.name))).mappings()
    return [dict(r) for r in rows]


def get_contact(conn: Connection, contact_id: int) -> dict:
    row = conn.execute(_contact_select().where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        raise NotFound("Contact")
    return dict(row)


def create_contact(conn: Connection, data: dict) -> int:
    _check_organization(conn, data.get("organization_id"))
    return conn.execute(insert(contacts).values(**data)).inserted_primary_key[0]


def update_contact(conn: Connection, contact_id: int, data: dict) -> None:
    _get(conn, contacts, contact_id, "Contact")
    _check_organization(conn, data.get("organization_id"))
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**data))


def contact_delete_impact(conn: Connection, contact_id: int) -> dict:
    _get(conn, contacts, contact_id, "Contact")
    n_activities = conn.scalar(
        select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
    )
    n_deals = conn.scalar(select(func.count()).select_from(deals).where(deals.c.contact_id == contact_id))
    return {"activities": n_activities, "deals": n_deals}


def delete_contact(conn: Connection, contact_id: int) -> None:
    """Its own activities go with it (CASCADE); its deals stay with no main contact (SET NULL)."""
    _get(conn, contacts, contact_id, "Contact")
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


# --------------------------------------------------------------------------
# Deals
# --------------------------------------------------------------------------


def _deal_select():
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
    ).select_from(
        deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id).outerjoin(
            contacts, deals.c.contact_id == contacts.c.id
        )
    )


def _enrich_deal(row: Any, today: date) -> dict:
    d = dict(row)
    d["open"] = is_open(d["stage"])
    d["late"] = is_late(d["stage"], d["close_date"], today)
    d["expected_cents"] = expected_cents(d["value_cents"], d["probability"])
    return d


def _stage_position_order():
    # Stage order (New → Lost), then the board position.
    from sqlalchemy import case

    return [case({k: i for i, k in enumerate(STAGE_KEYS)}, value=deals.c.stage), deals.c.position, deals.c.id]


def list_deals(conn: Connection) -> list[dict]:
    today = config.today()
    rows = conn.execute(_deal_select().order_by(*_stage_position_order())).mappings()
    return [_enrich_deal(r, today) for r in rows]


def get_deal(conn: Connection, deal_id: int) -> dict:
    row = conn.execute(_deal_select().where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound("Deal")
    return _enrich_deal(row, config.today())


def _column_ids(conn: Connection, stage: str, exclude: int | None = None) -> list[int]:
    q = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if exclude is not None:
        q = q.where(deals.c.id != exclude)
    return list(conn.execute(q).scalars())


def _renumber(conn: Connection, ids: list[int]) -> None:
    for i, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=i))


def _place(conn: Connection, deal_id: int, from_stage: str, to_stage: str, index: int) -> None:
    """Put the deal at `index` in its (new) column and renumber both columns 0..n-1."""
    target = _column_ids(conn, to_stage, exclude=deal_id)
    index = max(0, min(index, len(target)))
    target.insert(index, deal_id)
    _renumber(conn, target)
    if from_stage != to_stage:
        _renumber(conn, _column_ids(conn, from_stage))


def _make_customer(conn: Connection, contact_id: int) -> None:
    conn.execute(update(contacts).where(contacts.c.id == contact_id).values(status="customer"))


def _change_stage(
    conn: Connection,
    deal: dict,
    new_stage: str,
    *,
    probability: int | None = None,
    contact_id: int | None = None,
) -> None:
    """Rule 1: the side effects of a real stage change. Caller holds the transaction."""
    old_stage = deal["stage"]
    values: dict[str, Any] = {
        "stage": new_stage,
        "probability": probability if probability is not None else usual_probability(new_stage),
    }
    if new_stage in CLOSED_STAGES:
        values["close_date"] = config.today()
    conn.execute(update(deals).where(deals.c.id == deal["id"]).values(**values))
    conn.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal["id"],
            description=f"Moved from {label(old_stage)} to {label(new_stage)}",
            occurred_at=config.now(),
            from_stage=old_stage,
            to_stage=new_stage,
        )
    )
    if new_stage == "won" and contact_id is not None:
        _make_customer(conn, contact_id)


def _require_organization(data: dict) -> None:
    if data.get("organization_id") is None:
        raise Invalid("organization_id", "Choose an organization.")


def create_deal(conn: Connection, data: dict) -> int:
    """Rule 2: usual probability unless given; top of its column unless a position is given."""
    data = dict(data)
    _require_organization(data)
    _check_organization(conn, data["organization_id"])
    _check_contact(conn, data.get("contact_id"))
    stage = data["stage"]
    if data.get("probability") is None:
        data["probability"] = usual_probability(stage)
    if stage in CLOSED_STAGES and data.get("close_date") is None:
        data["close_date"] = config.today()
    position = data.pop("position", None) or 0
    data["position"] = 0
    deal_id = conn.execute(insert(deals).values(**data)).inserted_primary_key[0]
    _place(conn, deal_id, stage, stage, position)
    if stage == "won" and data.get("contact_id") is not None:
        _make_customer(conn, data["contact_id"])
    return deal_id


def update_deal(conn: Connection, deal_id: int, data: dict) -> None:
    """Save from the deal form or the API.

    A probability given in the same save as a stage change is kept (concern 9);
    with none given, a stage change takes the new stage's usual probability.
    Saving with the same stage changes nothing about the stage.
    """
    old = _get(conn, deals, deal_id, "Deal")
    data = dict(data)
    _require_organization(data)
    _check_organization(conn, data["organization_id"])
    _check_contact(conn, data.get("contact_id"))
    new_stage = data.pop("stage", old["stage"]) or old["stage"]
    probability = data.pop("probability", None)
    data.pop("position", None)
    if new_stage == old["stage"]:
        if probability is not None:
            data["probability"] = probability
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**data))
        return
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**data))
    _change_stage(conn, old, new_stage, probability=probability, contact_id=data.get("contact_id"))
    _place(conn, deal_id, old["stage"], new_stage, 0)


def move_deal(conn: Connection, deal_id: int, stage: str, index: int) -> None:
    """Rule 3: board move. A move always takes the new stage's usual probability."""
    if stage not in STAGE_KEYS:
        raise Invalid("stage", "Choose a stage.")
    if index < 0:
        raise Invalid("index", "Position must be 0 or more.")
    deal = _get(conn, deals, deal_id, "Deal")
    if stage != deal["stage"]:
        _change_stage(conn, deal, stage, contact_id=deal["contact_id"])
    _place(conn, deal_id, deal["stage"], stage, index)


def deal_delete_impact(conn: Connection, deal_id: int) -> dict:
    _get(conn, deals, deal_id, "Deal")
    n = conn.scalar(select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id))
    return {"activities": n}


def delete_deal(conn: Connection, deal_id: int) -> None:
    """Its activities, stage changes included, go with it (CASCADE)."""
    deal = _get(conn, deals, deal_id, "Deal")
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    _renumber(conn, _column_ids(conn, deal["stage"]))


# --------------------------------------------------------------------------
# Activities and timelines
# --------------------------------------------------------------------------


def _activity_select():
    deal_contacts = contacts.alias("deal_contacts")
    return select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
        deals.c.contact_id.label("deal_contact_id"),
        deal_contacts.c.name.label("deal_contact_name"),
    ).select_from(
        activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id)
        .outerjoin(deals, activities.c.deal_id == deals.c.id)
        .outerjoin(deal_contacts, deals.c.contact_id == deal_contacts.c.id)
    )


_NEWEST_FIRST = (activities.c.occurred_at.desc(), activities.c.id.desc())


def _activities(conn: Connection, where=None, limit: int | None = None) -> list[dict]:
    q = _activity_select()
    if where is not None:
        q = q.where(where)
    q = q.order_by(*_NEWEST_FIRST)
    if limit is not None:
        q = q.limit(limit)
    return [dict(r) for r in conn.execute(q).mappings()]


def get_activity(conn: Connection, activity_id: int) -> dict:
    rows = _activities(conn, activities.c.id == activity_id)
    if not rows:
        raise NotFound("Activity")
    return rows[0]


def _check_user_type(activity_type: str) -> None:
    if activity_type not in USER_ACTIVITY_TYPES:
        raise Invalid("type", "Choose note, call or email.")


def create_activity(conn: Connection, data: dict) -> int:
    data = dict(data)
    _check_user_type(data["type"])
    contact_id, deal_id = data.get("contact_id"), data.get("deal_id")
    if (contact_id is None) == (deal_id is None):
        raise Invalid("for", "Choose one contact or one deal.")
    if contact_id is not None:
        _check_contact(conn, contact_id)
    elif not _exists(conn, deals, deal_id):
        raise Invalid("deal_id", "That deal no longer exists. Choose another.")
    if data.get("occurred_at") is None:
        data["occurred_at"] = config.now()
    data.setdefault("done", False)
    return conn.execute(insert(activities).values(**data)).inserted_primary_key[0]


def _user_activity(conn: Connection, activity_id: int) -> dict:
    row = _get(conn, activities, activity_id, "Activity")
    if row["type"] == "stage_change":
        raise Conflict("Stage changes are kept as a record and can't be changed.")
    return row


def update_activity(conn: Connection, activity_id: int, data: dict) -> None:
    """Edits keep the activity's link to its contact or deal."""
    _user_activity(conn, activity_id)
    data = {k: v for k, v in data.items() if k not in ("contact_id", "deal_id")}
    _check_user_type(data["type"])
    if data.get("occurred_at") is None:
        data.pop("occurred_at", None)
    if "done" in data and data["done"] is None:
        data.pop("done")
    conn.execute(update(activities).where(activities.c.id == activity_id).values(**data))


def delete_activity(conn: Connection, activity_id: int) -> None:
    _user_activity(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


def set_activity_done(conn: Connection, activity_id: int, done: bool) -> None:
    row = _user_activity(conn, activity_id)
    if row["follow_up_date"] is None:
        raise Conflict("Only an activity with a follow-up date can be marked done.")
    conn.execute(update(activities).where(activities.c.id == activity_id).values(done=done))


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    _get(conn, deals, deal_id, "Deal")
    return _activities(conn, activities.c.deal_id == deal_id)


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    """Its own activities, plus those of deals where it is the main contact now (concern 7)."""
    _get(conn, contacts, contact_id, "Contact")
    its_deals = select(deals.c.id).where(deals.c.contact_id == contact_id)
    return _activities(
        conn, or_(activities.c.contact_id == contact_id, activities.c.deal_id.in_(its_deals))
    )


def organization_timeline(conn: Connection, organization_id: int) -> list[dict]:
    _get(conn, organizations, organization_id, "Organization")
    its_contacts = select(contacts.c.id).where(contacts.c.organization_id == organization_id)
    its_deals = select(deals.c.id).where(deals.c.organization_id == organization_id)
    return _activities(
        conn, or_(activities.c.contact_id.in_(its_contacts), activities.c.deal_id.in_(its_deals))
    )


# --------------------------------------------------------------------------
# Follow-ups
# --------------------------------------------------------------------------

FOLLOW_UP_GROUPS = ("overdue", "today", "next_7_days", "later")


def follow_up_group(follow_up_date: date, today: date) -> str:
    if follow_up_date < today:
        return "overdue"
    if follow_up_date == today:
        return "today"
    if follow_up_date <= today + timedelta(days=7):
        return "next_7_days"
    return "later"


def open_follow_ups(conn: Connection) -> list[dict]:
    """Rule 7: a follow-up date and not done. Oldest date first."""
    today = config.today()
    q = (
        _activity_select()
        .where(activities.c.follow_up_date.is_not(None), activities.c.done.is_(False))
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    out = []
    for r in conn.execute(q).mappings():
        d = dict(r)
        d["group"] = follow_up_group(d["follow_up_date"], today)
        d["days_late"] = max(0, (today - d["follow_up_date"]).days)
        out.append(d)
    return out


# --------------------------------------------------------------------------
# Stage history and the funnel
# --------------------------------------------------------------------------


def _stage_histories(conn: Connection) -> dict[int, list[tuple[datetime, str, str]]]:
    """deal id -> [(occurred_at, from_stage, to_stage)] oldest first."""
    histories: dict[int, list] = {}
    q = (
        select(activities.c.deal_id, activities.c.occurred_at, activities.c.from_stage, activities.c.to_stage)
        .where(activities.c.type == "stage_change")
        .order_by(activities.c.occurred_at, activities.c.id)
    )
    for r in conn.execute(q):
        histories.setdefault(r.deal_id, []).append((r.occurred_at, r.from_stage, r.to_stage))
    return histories


def stages_reached(current_stage: str, history: list[tuple[datetime, str, str]]) -> set[str]:
    """Every stage counted for a deal in the funnel (concern 5).

    A deal counts towards every open stage up to the furthest open stage it has
    ever been in (a deal created at Proposal has passed New and Qualified). Won
    deals count in every stage plus Won. Every deal counts at New at least.
    """
    visited = {current_stage}
    for _, from_stage, to_stage in history:
        visited.add(from_stage)
        visited.add(to_stage)
    if "won" in visited and current_stage == "won":
        return set(FUNNEL_STAGES)
    furthest = max((order(s) for s in visited if s in OPEN_STAGES), default=0)
    return {s for s in OPEN_STAGES if order(s) <= furthest}


def funnel(conn: Connection) -> list[dict]:
    histories = _stage_histories(conn)
    totals = {s: {"value_cents": 0, "count": 0} for s in FUNNEL_STAGES}
    for r in conn.execute(select(deals.c.id, deals.c.stage, deals.c.value_cents)):
        for s in stages_reached(r.stage, histories.get(r.id, [])):
            totals[s]["value_cents"] += r.value_cents
            totals[s]["count"] += 1
    out = []
    previous = None
    for s in FUNNEL_STAGES:
        value = totals[s]["value_cents"]
        conversion = None
        if previous is not None:
            conversion = round(value / previous * 100) if previous else None
        out.append({"stage": s, "label": label(s), **totals[s], "conversion_pct": conversion})
        previous = value
    return out


def stage_at(created_stage: str, history: list[tuple[datetime, str, str]], when: datetime) -> str:
    """The stage a deal was in at `when`, from its history."""
    stage = history[0][1] if history else created_stage
    for occurred_at, _, to_stage in history:
        if occurred_at <= when:
            stage = to_stage
    return stage


# --------------------------------------------------------------------------
# Dashboard
# --------------------------------------------------------------------------


def _month_start(d: date) -> date:
    return d.replace(day=1)


def _add_months(d: date, n: int) -> date:
    month = d.month - 1 + n
    return date(d.year + month // 12, month % 12 + 1, 1)


def _pct_change(current: int, previous: int) -> int | None:
    if previous == 0:
        return None
    return round((current - previous) / previous * 100)


def dashboard(conn: Connection) -> dict:
    today = config.today()
    this_month = _month_start(today)
    first_month = _add_months(this_month, -11)
    all_deals = list_deals(conn)
    histories = _stage_histories(conn)

    # Won revenue and won/lost counts by month, last 12 months including this one.
    months = []
    by_key: dict[str, dict] = {}
    for i in range(12):
        m = _add_months(first_month, i)
        entry = {
            "month": m.strftime("%Y-%m"),
            "label": m.strftime("%b"),
            "year": m.year,
            "won_cents": 0,
            "won_count": 0,
            "lost_count": 0,
        }
        months.append(entry)
        by_key[entry["month"]] = entry
    for d in all_deals:
        if d["stage"] not in CLOSED_STAGES or d["close_date"] is None:
            continue
        entry = by_key.get(d["close_date"].strftime("%Y-%m"))
        if entry is None:
            continue
        if d["stage"] == "won":
            entry["won_cents"] += d["value_cents"]
            entry["won_count"] += 1
        else:
            entry["lost_count"] += 1
    current, previous = months[-1], months[-2]

    # Open pipeline now, and expected revenue as it stood at the start of this month.
    open_deals = [d for d in all_deals if d["open"]]
    pipeline_value = sum(d["value_cents"] for d in open_deals)
    pipeline_expected = sum(d["expected_cents"] for d in open_deals)
    month_start_dt = datetime.combine(this_month, datetime.min.time())
    expected_last_month = 0
    for d in all_deals:
        created = d["created_at"]
        if created is None or created >= month_start_dt:
            continue
        stage_then = stage_at(d["stage"], histories.get(d["id"], []), month_start_dt)
        if is_open(stage_then):
            expected_last_month += expected_cents(d["value_cents"], usual_probability(stage_then))

    by_stage = []
    for s in OPEN_STAGES:
        in_stage = [d for d in open_deals if d["stage"] == s]
        by_stage.append(
            {
                "stage": s,
                "label": label(s),
                "count": len(in_stage),
                "value_cents": sum(d["value_cents"] for d in in_stage),
                "expected_cents": sum(d["expected_cents"] for d in in_stage),
                "probability": usual_probability(s),
            }
        )

    late = [d for d in open_deals if d["late"]]

    groups: dict[str, list] = {g: [] for g in FOLLOW_UP_GROUPS}
    for f in open_follow_ups(conn):
        groups[f["group"]].append(f)

    return {
        "today": today,
        "months": months,
        "this_month": {k: current[k] for k in ("month", "won_cents", "won_count", "lost_count")},
        "last_month": {k: previous[k] for k in ("month", "label", "won_cents", "won_count", "lost_count")},
        "revenue_change_pct": _pct_change(current["won_cents"], previous["won_cents"]),
        "won_count_change": current["won_count"] - previous["won_count"],
        "open_pipeline": {
            "count": len(open_deals),
            "value_cents": pipeline_value,
            "expected_cents": pipeline_expected,
            "expected_last_month_cents": expected_last_month,
            "expected_change_pct": _pct_change(pipeline_expected, expected_last_month),
        },
        "by_stage": by_stage,
        "late": {"count": len(late), "value_cents": sum(d["value_cents"] for d in late)},
        "funnel": funnel(conn),
        "follow_ups": groups,
        "recent_activity": _activities(conn, limit=15),
    }


# --------------------------------------------------------------------------
# Meta and counts
# --------------------------------------------------------------------------


def counts(conn: Connection) -> dict:
    return {
        "organizations": conn.scalar(select(func.count()).select_from(organizations)),
        "contacts": conn.scalar(select(func.count()).select_from(contacts)),
        "deals": conn.scalar(select(func.count()).select_from(deals)),
    }
