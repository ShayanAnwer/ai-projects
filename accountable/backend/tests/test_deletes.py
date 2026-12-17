from accountable import services
from accountable.db import activities, contacts, deals, organizations
from sqlalchemy import func, select

from .conftest import make_activity, make_contact, make_deal, make_org, row


def _count(conn, table, *where):
    return conn.scalar(select(func.count()).select_from(table).where(*where))


def test_deleting_an_organization_keeps_its_contacts_and_deals(conn):
    org = make_org(conn)
    other = make_org(conn, "Other")
    c1 = make_contact(conn, "C1", organization_id=org)
    c2 = make_contact(conn, "C2", organization_id=org)
    c3 = make_contact(conn, "C3", organization_id=other)
    d1 = make_deal(conn, "D1", organization_id=org, contact_id=c1)
    note = make_activity(conn, contact_id=c1)

    impact = services.organization_delete_impact(conn, org)
    assert impact == {"contacts": 2, "deals": 1}
    services.delete_organization(conn, org)

    assert row(conn, organizations, org) is None
    assert row(conn, contacts, c1)["organization_id"] is None
    assert row(conn, contacts, c2)["organization_id"] is None
    assert row(conn, contacts, c3)["organization_id"] == other
    assert row(conn, deals, d1)["organization_id"] is None
    assert row(conn, deals, d1)["contact_id"] == c1
    assert row(conn, activities, note) is not None
    # What the dialog said is what happened: the 2 contacts and 1 deal are kept.
    assert _count(conn, contacts, contacts.c.id.in_([c1, c2])) == impact["contacts"]
    assert _count(conn, deals, deals.c.id == d1) == impact["deals"]


def test_deleting_a_contact_deletes_its_activities_and_keeps_its_deals(conn):
    org = make_org(conn)
    c = make_contact(conn, organization_id=org)
    d = make_deal(conn, organization_id=org, contact_id=c)
    a1 = make_activity(conn, contact_id=c)
    a2 = make_activity(conn, contact_id=c, type="call")
    deal_note = make_activity(conn, deal_id=d)

    impact = services.contact_delete_impact(conn, c)
    assert impact == {"activities": 2, "deals": 1}
    services.delete_contact(conn, c)

    assert row(conn, contacts, c) is None
    assert row(conn, activities, a1) is None and row(conn, activities, a2) is None
    assert row(conn, deals, d)["contact_id"] is None
    assert row(conn, deals, d)["organization_id"] == org
    assert row(conn, activities, deal_note) is not None


def test_deleting_a_deal_deletes_its_activities_including_stage_changes(conn):
    org = make_org(conn)
    c = make_contact(conn, organization_id=org)
    d = make_deal(conn, organization_id=org, contact_id=c, stage="proposal")
    keep = make_deal(conn, "Keep", organization_id=org, stage="proposal")
    services.move_deal(conn, d, "negotiation", 0)
    make_activity(conn, deal_id=d)
    contact_note = make_activity(conn, contact_id=c)

    impact = services.deal_delete_impact(conn, d)
    assert impact == {"activities": 2}
    services.delete_deal(conn, d)

    assert row(conn, deals, d) is None
    assert _count(conn, activities, activities.c.deal_id == d) == 0
    assert row(conn, activities, contact_note) is not None
    assert row(conn, contacts, c) is not None
    assert row(conn, deals, keep)["position"] == 0


def test_delete_missing_record_raises(conn):
    import pytest
    from accountable.errors import NotFound

    for fn in (
        services.delete_organization,
        services.delete_contact,
        services.delete_deal,
        services.organization_delete_impact,
        services.contact_delete_impact,
        services.deal_delete_impact,
    ):
        with pytest.raises(NotFound):
            fn(conn, 999)
