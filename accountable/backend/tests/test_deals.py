from datetime import date, timedelta

import pytest
from accountable import services
from accountable.db import deals
from accountable.errors import Invalid

from .conftest import TODAY, column, make_deal, make_org, row


@pytest.mark.parametrize("stage,probability", [("new", 10), ("qualified", 25), ("proposal", 50), ("negotiation", 75)])
def test_new_deal_gets_its_stage_probability(conn, stage, probability):
    deal_id = make_deal(conn, stage=stage)
    assert row(conn, deals, deal_id)["probability"] == probability


def test_new_deal_keeps_a_given_probability(conn):
    deal_id = make_deal(conn, stage="new", probability=40)
    assert row(conn, deals, deal_id)["probability"] == 40


def test_new_deal_goes_to_the_top_of_its_column(conn):
    org = make_org(conn)
    first = make_deal(conn, "First", organization_id=org, stage="proposal")
    second = make_deal(conn, "Second", organization_id=org, stage="proposal")
    third = make_deal(conn, "Third", organization_id=org, stage="proposal")
    assert column(conn, "proposal") == ([third, second, first], [0, 1, 2])


def test_new_deal_at_a_given_position(conn):
    org = make_org(conn)
    a = make_deal(conn, "A", organization_id=org)
    b = make_deal(conn, "B", organization_id=org)
    c = make_deal(conn, "C", organization_id=org, position=1)
    assert column(conn, "new") == ([b, c, a], [0, 1, 2])


def test_organization_required_on_create(conn):
    with pytest.raises(Invalid) as e:
        services.create_deal(conn, {"name": "X", "organization_id": None, "stage": "new", "value_cents": 0})
    assert e.value.problems == [{"field": "organization_id", "message": "Choose an organization."}]


def test_organization_required_on_update(conn):
    deal_id = make_deal(conn)
    with pytest.raises(Invalid) as e:
        services.update_deal(conn, deal_id, {"name": "X", "organization_id": None, "stage": "new", "value_cents": 0})
    assert e.value.problems[0]["field"] == "organization_id"


def test_missing_organization_or_contact_rejected(conn):
    with pytest.raises(Invalid):
        services.create_deal(conn, {"name": "X", "organization_id": 999, "stage": "new", "value_cents": 0})
    org = make_org(conn)
    with pytest.raises(Invalid) as e:
        services.create_deal(
            conn, {"name": "X", "organization_id": org, "contact_id": 999, "stage": "new", "value_cents": 0}
        )
    assert e.value.problems[0]["field"] == "contact_id"


def test_value_stored_in_cents(conn):
    deal_id = make_deal(conn, value_cents=1_250_050)
    assert row(conn, deals, deal_id)["value_cents"] == 1_250_050


def test_negative_value_rejected_by_the_database(conn):
    from sqlalchemy.exc import IntegrityError

    with pytest.raises(IntegrityError):
        make_deal(conn, value_cents=-1)


def _listed(conn, deal_id):
    return next(d for d in services.list_deals(conn) if d["id"] == deal_id)


def test_late_and_expected(conn):
    org = make_org(conn)
    past = make_deal(
        conn, "Past", organization_id=org, stage="proposal", value_cents=2_000_000, close_date=TODAY - timedelta(days=1)
    )
    due_today = make_deal(conn, "Today", organization_id=org, stage="proposal", close_date=TODAY)
    future = make_deal(conn, "Future", organization_id=org, stage="proposal", close_date=TODAY + timedelta(days=5))
    no_date = make_deal(conn, "No date", organization_id=org, stage="proposal")
    won_past = make_deal(conn, "Won", organization_id=org, stage="won", close_date=date(2026, 6, 1))
    lost_past = make_deal(conn, "Lost", organization_id=org, stage="lost", close_date=date(2026, 6, 1))
    assert _listed(conn, past)["late"] is True
    assert _listed(conn, due_today)["late"] is False
    assert _listed(conn, future)["late"] is False
    assert _listed(conn, no_date)["late"] is False
    assert _listed(conn, won_past)["late"] is False
    assert _listed(conn, lost_past)["late"] is False
    assert _listed(conn, past)["expected_cents"] == 1_000_000
    assert _listed(conn, won_past)["expected_cents"] == _listed(conn, won_past)["value_cents"]
    assert _listed(conn, lost_past)["expected_cents"] == 0


def test_expected_rounds_to_a_cent(conn):
    assert services.expected_cents(333, 25) == 83
    assert services.expected_cents(1_234_567, 75) == 925_925


def test_list_includes_names(conn):
    from .conftest import make_contact

    org = make_org(conn, "Northwind")
    c = make_contact(conn, "Maria", organization_id=org)
    deal_id = make_deal(conn, organization_id=org, contact_id=c)
    d = _listed(conn, deal_id)
    assert (d["organization_name"], d["contact_name"]) == ("Northwind", "Maria")


def test_created_at_won_sets_close_date_and_customer(conn):
    from accountable.db import contacts

    from .conftest import make_contact

    org = make_org(conn)
    c = make_contact(conn, organization_id=org)
    deal_id = make_deal(conn, organization_id=org, contact_id=c, stage="won")
    assert row(conn, deals, deal_id)["close_date"] == TODAY
    assert row(conn, contacts, c)["status"] == "customer"
