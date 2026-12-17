from datetime import datetime

from accountable import services

from .conftest import make_activity, make_contact, make_deal, make_org


def _at(day, hour=9):
    return datetime(2026, 12, day, hour)


def _ids(entries):
    return [e["id"] for e in entries]


def test_deal_timeline_newest_first(conn):
    d = make_deal(conn)
    a1 = make_activity(conn, deal_id=d, occurred_at=_at(1))
    a3 = make_activity(conn, deal_id=d, occurred_at=_at(3))
    a2 = make_activity(conn, deal_id=d, occurred_at=_at(2))
    make_activity(conn, deal_id=make_deal(conn, "Other"), occurred_at=_at(4))
    assert _ids(services.deal_timeline(conn, d)) == [a3, a2, a1]


def test_contact_timeline_includes_its_main_contact_deals_only(conn):
    org = make_org(conn)
    c = make_contact(conn, organization_id=org)
    other = make_contact(conn, "Other", organization_id=org)
    its_deal = make_deal(conn, "Its deal", organization_id=org, contact_id=c)
    other_deal = make_deal(conn, "Other deal", organization_id=org, contact_id=other)
    own = make_activity(conn, contact_id=c, occurred_at=_at(1))
    on_deal = make_activity(conn, deal_id=its_deal, occurred_at=_at(2))
    make_activity(conn, deal_id=other_deal, occurred_at=_at(3))
    make_activity(conn, contact_id=other, occurred_at=_at(4))
    timeline = services.contact_timeline(conn, c)
    assert _ids(timeline) == [on_deal, own]
    assert timeline[0]["deal_name"] == "Its deal"


def test_changing_main_contact_moves_deal_entries(conn):
    """Concern 7: worked out when read."""
    org = make_org(conn)
    first = make_contact(conn, "First", organization_id=org)
    second = make_contact(conn, "Second", organization_id=org)
    d = make_deal(conn, organization_id=org, contact_id=first)
    a = make_activity(conn, deal_id=d)
    assert _ids(services.contact_timeline(conn, first)) == [a]
    services.update_deal(
        conn,
        d,
        {"name": "Acme renewal", "organization_id": org, "contact_id": second, "stage": "new", "value_cents": 100},
    )
    assert _ids(services.contact_timeline(conn, first)) == []
    assert _ids(services.contact_timeline(conn, second)) == [a]
    services.update_deal(
        conn,
        d,
        {"name": "Acme renewal", "organization_id": org, "contact_id": None, "stage": "new", "value_cents": 100},
    )
    assert _ids(services.contact_timeline(conn, second)) == []
    assert _ids(services.deal_timeline(conn, d)) == [a]


def test_organization_timeline_has_contacts_and_deals_without_repeats(conn):
    org = make_org(conn)
    other_org = make_org(conn, "Other")
    c = make_contact(conn, organization_id=org)
    d = make_deal(conn, organization_id=org, contact_id=c)
    elsewhere = make_deal(conn, "Elsewhere", organization_id=other_org, contact_id=c)
    on_contact = make_activity(conn, contact_id=c, occurred_at=_at(1))
    on_deal = make_activity(conn, deal_id=d, occurred_at=_at(2))
    make_activity(conn, deal_id=elsewhere, occurred_at=_at(3))
    make_activity(conn, contact_id=make_contact(conn, "Stranger"), occurred_at=_at(4))
    ids = _ids(services.organization_timeline(conn, org))
    assert ids == [on_deal, on_contact]
    assert len(ids) == len(set(ids))


def test_stage_changes_are_in_timelines(conn):
    org = make_org(conn)
    c = make_contact(conn, organization_id=org)
    d = make_deal(conn, organization_id=org, contact_id=c, stage="proposal")
    services.move_deal(conn, d, "negotiation", 0)
    for timeline in (
        services.deal_timeline(conn, d),
        services.contact_timeline(conn, c),
        services.organization_timeline(conn, org),
    ):
        assert timeline[0]["type"] == "stage_change"
        assert timeline[0]["description"] == "Moved from Proposal to Negotiation"
