from datetime import date, datetime

import pytest
from accountable import services
from accountable.db import activities
from accountable.errors import Conflict, Invalid

from .conftest import TODAY, make_activity, make_contact, make_deal, row


def test_create_on_a_contact_and_on_a_deal(conn):
    c = make_contact(conn)
    d = make_deal(conn)
    a = make_activity(conn, contact_id=c, type="call", description="Intro call")
    b = make_activity(conn, deal_id=d, type="email", description="Sent quote")
    assert row(conn, activities, a)["contact_id"] == c
    assert row(conn, activities, b)["deal_id"] == d


def test_date_defaults_to_now(conn):
    a = make_activity(conn, contact_id=make_contact(conn))
    assert row(conn, activities, a)["occurred_at"].date() == TODAY


def test_needs_exactly_one_of_contact_and_deal(conn):
    c = make_contact(conn)
    d = make_deal(conn)
    with pytest.raises(Invalid):
        make_activity(conn)
    with pytest.raises(Invalid):
        make_activity(conn, contact_id=c, deal_id=d)


def test_missing_record_rejected(conn):
    with pytest.raises(Invalid):
        make_activity(conn, contact_id=999)
    with pytest.raises(Invalid):
        make_activity(conn, deal_id=999)


def test_stage_change_cannot_be_created(conn):
    with pytest.raises(Invalid) as e:
        make_activity(conn, contact_id=make_contact(conn), type="stage_change")
    assert e.value.problems[0]["field"] == "type"


def _stage_change(conn):
    d = make_deal(conn, stage="new")
    services.move_deal(conn, d, "qualified", 0)
    return services.deal_timeline(conn, d)[0]["id"]


def test_stage_change_cannot_be_edited_deleted_or_marked_done(conn):
    a = _stage_change(conn)
    with pytest.raises(Conflict):
        services.update_activity(conn, a, {"type": "note", "description": "x"})
    with pytest.raises(Conflict):
        services.delete_activity(conn, a)
    with pytest.raises(Conflict):
        services.set_activity_done(conn, a, True)
    assert row(conn, activities, a)["description"] == "Moved from New to Qualified"


def test_follow_up_done_and_not_done(conn):
    a = make_activity(conn, contact_id=make_contact(conn), follow_up_date=date(2026, 12, 12))
    assert [f["id"] for f in services.open_follow_ups(conn)] == [a]
    services.set_activity_done(conn, a, True)
    assert row(conn, activities, a)["done"] is True
    assert services.open_follow_ups(conn) == []
    services.set_activity_done(conn, a, False)
    assert [f["id"] for f in services.open_follow_ups(conn)] == [a]


def test_done_needs_a_follow_up_date(conn):
    a = make_activity(conn, contact_id=make_contact(conn))
    with pytest.raises(Conflict):
        services.set_activity_done(conn, a, True)


def test_editing_keeps_its_link(conn):
    c = make_contact(conn)
    other = make_contact(conn, "Other")
    a = make_activity(conn, contact_id=c)
    services.update_activity(
        conn,
        a,
        {
            "type": "call",
            "description": "Edited",
            "occurred_at": datetime(2026, 12, 1, 9, 30),
            "follow_up_date": date(2026, 12, 20),
            "contact_id": other,
        },
    )
    r = row(conn, activities, a)
    assert (r["type"], r["description"], r["contact_id"]) == ("call", "Edited", c)
    assert r["occurred_at"] == datetime(2026, 12, 1, 9, 30)
    assert r["follow_up_date"] == date(2026, 12, 20)


def test_delete(conn):
    a = make_activity(conn, contact_id=make_contact(conn))
    services.delete_activity(conn, a)
    assert row(conn, activities, a) is None


@pytest.mark.parametrize(
    "follow_up,group",
    [
        (date(2026, 12, 9), "overdue"),
        (date(2026, 12, 10), "today"),
        (date(2026, 12, 11), "next_7_days"),
        (date(2026, 12, 17), "next_7_days"),
        (date(2026, 12, 18), "later"),
    ],
)
def test_follow_up_groups(follow_up, group):
    assert services.follow_up_group(follow_up, TODAY) == group


def test_days_late(conn):
    make_activity(conn, contact_id=make_contact(conn), follow_up_date=date(2026, 12, 5))
    assert services.open_follow_ups(conn)[0]["days_late"] == 5
