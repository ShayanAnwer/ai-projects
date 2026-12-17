"""Dashboard figures on a small hand-built data set, worked out by hand. Today is 2026-12-10."""

from datetime import date, datetime

import pytest
from accountable import services
from accountable.db import activities, deals
from accountable.stages import label, usual_probability
from sqlalchemy import insert, update

from .conftest import make_activity, make_contact, make_deal, make_org


def _deal(conn, org, name, dollars, stage, close=None, path=(), created=datetime(2026, 10, 1, 9), probability=None):
    """A deal at `stage`, with a stage history given as [(from, to, when), ...]."""
    first = path[0][0] if path else stage
    deal_id = make_deal(conn, name, organization_id=org, stage=first, value_cents=dollars * 100)
    for from_stage, to_stage, when in path:
        conn.execute(
            insert(activities).values(
                type="stage_change",
                deal_id=deal_id,
                occurred_at=when,
                from_stage=from_stage,
                to_stage=to_stage,
                description=f"Moved from {label(from_stage)} to {label(to_stage)}",
            )
        )
    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(
            stage=stage,
            close_date=close,
            created_at=created,
            probability=probability if probability is not None else usual_probability(stage),
        )
    )
    return deal_id


def d(month, day, hour=10):
    return datetime(2026, month, day, hour)


@pytest.fixture
def figures(conn):
    org = make_org(conn)
    _deal(
        conn,
        org,
        "W1",
        10_000,
        "won",
        date(2026, 12, 3),
        [
            ("new", "qualified", d(11, 1)),
            ("qualified", "proposal", d(11, 10)),
            ("proposal", "negotiation", d(11, 20)),
            ("negotiation", "won", d(12, 3)),
        ],
    )
    _deal(conn, org, "W2", 5_000, "won", date(2026, 12, 5), [("proposal", "won", d(12, 5))])
    _deal(conn, org, "W3", 6_000, "won", date(2026, 11, 15))
    _deal(conn, org, "W4 too old", 1_000, "won", date(2025, 12, 20))
    _deal(conn, org, "W5", 2_000, "won", date(2026, 1, 31))
    _deal(
        conn,
        org,
        "L1",
        3_000,
        "lost",
        date(2026, 12, 1),
        [("new", "qualified", d(11, 5)), ("qualified", "lost", d(12, 1))],
    )
    _deal(
        conn,
        org,
        "L2",
        7_000,
        "lost",
        date(2026, 10, 10),
        [("proposal", "negotiation", d(9, 10)), ("negotiation", "lost", d(10, 10))],
    )
    _deal(conn, org, "N1", 1_000, "new", date(2026, 12, 20), created=d(12, 5))
    _deal(conn, org, "Q1", 4_000, "qualified", date(2026, 12, 1), [("new", "qualified", d(11, 15))])
    _deal(conn, org, "P1", 8_000, "proposal", date(2027, 1, 15))
    _deal(
        conn,
        org,
        "P2",
        2_000,
        "proposal",
        date(2026, 12, 9),
        [("new", "negotiation", d(11, 2)), ("negotiation", "proposal", d(12, 2))],
        probability=90,
    )
    return services.dashboard(conn)


def test_months_cover_the_last_12_including_this_one(figures):
    months = figures["months"]
    assert [m["month"] for m in months] == [f"2026-{m:02d}" for m in range(1, 13)]
    by = {m["month"]: m for m in months}
    assert (by["2026-12"]["won_cents"], by["2026-12"]["won_count"], by["2026-12"]["lost_count"]) == (1_500_000, 2, 1)
    assert (by["2026-11"]["won_cents"], by["2026-11"]["won_count"], by["2026-11"]["lost_count"]) == (600_000, 1, 0)
    assert by["2026-10"]["lost_count"] == 1
    assert by["2026-01"]["won_cents"] == 200_000
    assert sum(m["won_cents"] for m in months) == 2_300_000  # W4 is 12 months back and left out
    assert months[-1]["label"] == "Dec"


def test_this_month_against_last_month(figures):
    assert figures["this_month"]["won_cents"] == 1_500_000
    assert figures["last_month"]["won_cents"] == 600_000
    assert figures["revenue_change_pct"] == 150
    assert figures["won_count_change"] == 1


def test_open_pipeline_and_expected(figures):
    p = figures["open_pipeline"]
    assert (p["count"], p["value_cents"]) == (4, 1_500_000)
    # 1,000×10% + 4,000×25% + 8,000×50% + 2,000×90% (hand-set) = 6,900
    assert p["expected_cents"] == 690_000
    # At the start of the month: W1 in Negotiation 7,500 + W2 in Proposal 2,500 + L1 in Qualified 750
    # + Q1 1,000 + P1 4,000 + P2 in Negotiation 1,500 = 17,250 (N1 didn't exist yet).
    assert p["expected_last_month_cents"] == 1_725_000
    assert p["expected_change_pct"] == -60


def test_by_stage(figures):
    by = {s["stage"]: s for s in figures["by_stage"]}
    assert list(by) == ["new", "qualified", "proposal", "negotiation"]
    assert (by["new"]["count"], by["new"]["value_cents"], by["new"]["expected_cents"]) == (1, 100_000, 10_000)
    assert (by["qualified"]["count"], by["qualified"]["value_cents"], by["qualified"]["expected_cents"]) == (
        1,
        400_000,
        100_000,
    )
    assert (by["proposal"]["count"], by["proposal"]["value_cents"], by["proposal"]["expected_cents"]) == (
        2,
        1_000_000,
        580_000,
    )
    assert (by["negotiation"]["count"], by["negotiation"]["value_cents"]) == (0, 0)
    assert by["qualified"]["probability"] == 25


def test_late(figures):
    assert figures["late"] == {"count": 2, "value_cents": 600_000}


def test_funnel(figures):
    """Concern 5, worked by hand:
    New 49k (every deal); Qualified 48k (not N1); Proposal 41k (not L1, Q1);
    Negotiation 33k (not P1; P2 went back from Negotiation but still reached it); Won 24k."""
    f = {s["stage"]: s for s in figures["funnel"]}
    assert list(f) == ["new", "qualified", "proposal", "negotiation", "won"]
    assert [f[s]["value_cents"] // 100 for s in f] == [49_000, 48_000, 41_000, 33_000, 24_000]
    assert [f[s]["conversion_pct"] for s in f] == [None, 98, 85, 80, 73]
    assert f["won"]["count"] == 5


def test_stages_reached():
    assert services.stages_reached("proposal", []) == {"new", "qualified", "proposal"}
    assert services.stages_reached("lost", []) == {"new"}
    assert services.stages_reached("won", []) == {"new", "qualified", "proposal", "negotiation", "won"}
    history = [(d(1, 1), "new", "negotiation"), (d(1, 2), "negotiation", "lost")]
    assert services.stages_reached("lost", history) == {"new", "qualified", "proposal", "negotiation"}
    # Left Won for an open stage: no longer counts as Won.
    assert "won" not in services.stages_reached(
        "proposal", [(d(1, 1), "proposal", "won"), (d(1, 2), "won", "proposal")]
    )


def test_follow_up_groups(conn):
    c = make_contact(conn)
    ids = {}
    for name, day in [("late2", 8), ("late9", 1), ("today", 10), ("tomorrow", 11), ("week", 17), ("later", 18)]:
        ids[name] = make_activity(conn, contact_id=c, description=name, follow_up_date=date(2026, 12, day))
    done = make_activity(conn, contact_id=c, description="done", follow_up_date=date(2026, 12, 5), done=True)
    make_activity(conn, contact_id=c, description="no follow-up")
    groups = services.dashboard(conn)["follow_ups"]
    names = {g: [f["description"] for f in items] for g, items in groups.items()}
    assert names == {
        "overdue": ["late9", "late2"],
        "today": ["today"],
        "next_7_days": ["tomorrow", "week"],
        "later": ["later"],
    }
    assert [f["days_late"] for f in groups["overdue"]] == [9, 2]
    assert done not in {f["id"] for items in groups.values() for f in items}


def test_recent_activity_is_the_last_15_newest_first(conn):
    c = make_contact(conn)
    deal_id = make_deal(conn, stage="new")
    for day in range(1, 21):
        make_activity(conn, contact_id=c, description=f"day {day}", occurred_at=datetime(2026, 11, day, 9))
    services.move_deal(conn, deal_id, "qualified", 0)  # today, so newest
    recent = services.dashboard(conn)["recent_activity"]
    assert len(recent) == 15
    assert recent[0]["type"] == "stage_change"
    assert [r["description"] for r in recent[1:4]] == ["day 20", "day 19", "day 18"]
    times = [r["occurred_at"] for r in recent]
    assert times == sorted(times, reverse=True)


def test_empty_database(conn):
    f = services.dashboard(conn)
    assert f["revenue_change_pct"] is None
    assert f["open_pipeline"]["count"] == 0
    assert all(s["value_cents"] == 0 for s in f["funnel"])
    assert f["recent_activity"] == []
