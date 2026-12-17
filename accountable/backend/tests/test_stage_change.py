from datetime import date

import pytest
from accountable import db, services
from accountable.db import activities, contacts, deals
from sqlalchemy import select

from .conftest import TODAY, make_contact, make_deal, make_org, row


def _stage_changes(conn, deal_id):
    return (
        conn.execute(select(activities).where(activities.c.deal_id == deal_id, activities.c.type == "stage_change"))
        .mappings()
        .all()
    )


def _form(conn, deal_id, **changes):
    """What the deal form sends: the deal as it is, with some fields changed."""
    d = row(conn, deals, deal_id)
    data = {k: d[k] for k in ("name", "organization_id", "contact_id", "stage", "value_cents", "close_date")}
    data.update(changes)
    return data


def test_probability_takes_the_new_stage(conn):
    deal_id = make_deal(conn, stage="proposal")
    services.move_deal(conn, deal_id, "negotiation", 0)
    assert row(conn, deals, deal_id)["probability"] == 75


def test_hand_set_probability_kept_until_stage_changes(conn):
    deal_id = make_deal(conn, stage="proposal")
    services.update_deal(conn, deal_id, _form(conn, deal_id, probability=60))
    assert row(conn, deals, deal_id)["probability"] == 60
    # Saving again without a probability keeps the hand-set one.
    services.update_deal(conn, deal_id, _form(conn, deal_id, name="Renamed"))
    assert row(conn, deals, deal_id)["probability"] == 60
    # A stage change takes the new stage's usual probability.
    services.update_deal(conn, deal_id, _form(conn, deal_id, stage="negotiation"))
    assert row(conn, deals, deal_id)["probability"] == 75


def test_probability_given_in_same_save_as_stage_change_is_kept(conn):
    """Concern 9."""
    deal_id = make_deal(conn, stage="proposal")
    services.update_deal(conn, deal_id, _form(conn, deal_id, stage="negotiation", probability=80))
    d = row(conn, deals, deal_id)
    assert (d["stage"], d["probability"]) == ("negotiation", 80)


def test_board_move_always_takes_usual_probability(conn):
    deal_id = make_deal(conn, stage="proposal", probability=90)
    services.move_deal(conn, deal_id, "qualified", 0)
    assert row(conn, deals, deal_id)["probability"] == 25


def test_stage_change_activity_added(conn):
    deal_id = make_deal(conn, stage="proposal")
    services.move_deal(conn, deal_id, "negotiation", 0)
    changes = _stage_changes(conn, deal_id)
    assert len(changes) == 1
    a = changes[0]
    assert a["description"] == "Moved from Proposal to Negotiation"
    assert (a["from_stage"], a["to_stage"]) == ("proposal", "negotiation")
    assert a["occurred_at"].date() == TODAY


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_won_and_lost_set_close_date_to_today(conn, stage):
    deal_id = make_deal(conn, stage="negotiation", close_date=date(2027, 3, 1))
    services.move_deal(conn, deal_id, stage, 0)
    assert row(conn, deals, deal_id)["close_date"] == TODAY


def test_won_through_the_form_sets_close_date_even_if_form_sends_another(conn):
    deal_id = make_deal(conn, stage="negotiation", close_date=date(2027, 3, 1))
    services.update_deal(conn, deal_id, _form(conn, deal_id, stage="won", probability=100))
    assert row(conn, deals, deal_id)["close_date"] == TODAY


def test_won_makes_main_contact_a_customer(conn):
    org = make_org(conn)
    contact_id = make_contact(conn, organization_id=org, status="lead")
    deal_id = make_deal(conn, organization_id=org, contact_id=contact_id, stage="proposal")
    services.move_deal(conn, deal_id, "won", 0)
    assert row(conn, contacts, contact_id)["status"] == "customer"


def test_won_through_form_uses_the_newly_chosen_contact(conn):
    org = make_org(conn)
    old_c = make_contact(conn, "Old", organization_id=org)
    new_c = make_contact(conn, "New", organization_id=org)
    deal_id = make_deal(conn, organization_id=org, contact_id=old_c, stage="proposal")
    services.update_deal(conn, deal_id, _form(conn, deal_id, stage="won", contact_id=new_c))
    assert row(conn, contacts, new_c)["status"] == "customer"
    assert row(conn, contacts, old_c)["status"] == "lead"


def test_won_with_no_contact_works(conn):
    deal_id = make_deal(conn, stage="proposal")
    services.move_deal(conn, deal_id, "won", 0)
    d = row(conn, deals, deal_id)
    assert (d["stage"], d["probability"], d["close_date"]) == ("won", 100, TODAY)


def test_lost_leaves_the_contact_alone(conn):
    org = make_org(conn)
    contact_id = make_contact(conn, organization_id=org, status="qualified")
    deal_id = make_deal(conn, organization_id=org, contact_id=contact_id, stage="proposal")
    services.move_deal(conn, deal_id, "lost", 0)
    assert row(conn, contacts, contact_id)["status"] == "qualified"
    assert row(conn, deals, deal_id)["probability"] == 0


def test_leaving_won_keeps_close_date_and_takes_new_probability(conn):
    """Concern 8."""
    org = make_org(conn)
    contact_id = make_contact(conn, organization_id=org)
    deal_id = make_deal(conn, organization_id=org, contact_id=contact_id, stage="won", close_date=date(2026, 11, 20))
    services.move_deal(conn, deal_id, "negotiation", 0)
    d = row(conn, deals, deal_id)
    assert (d["stage"], d["probability"], d["close_date"]) == ("negotiation", 75, date(2026, 11, 20))
    assert row(conn, contacts, contact_id)["status"] == "customer"


def test_saving_with_the_same_stage_changes_nothing(conn):
    deal_id = make_deal(conn, stage="won", close_date=date(2026, 11, 20))
    before = row(conn, deals, deal_id)
    services.update_deal(conn, deal_id, _form(conn, deal_id))
    services.move_deal(conn, deal_id, "won", 0)
    after = row(conn, deals, deal_id)
    assert _stage_changes(conn, deal_id) == []
    assert (after["close_date"], after["probability"]) == (before["close_date"], before["probability"])


def test_stage_change_is_one_transaction(engine, monkeypatch):
    with engine.begin() as conn:
        org = make_org(conn)
        contact_id = make_contact(conn, organization_id=org)
        deal_id = make_deal(conn, organization_id=org, contact_id=contact_id, stage="proposal")

    def broken(*_a, **_k):
        raise RuntimeError("disk full")

    monkeypatch.setattr(services, "_make_customer", broken)
    with pytest.raises(RuntimeError), engine.begin() as conn:
        services.move_deal(conn, deal_id, "won", 0)
    with engine.connect() as conn:
        d = row(conn, deals, deal_id)
        assert (d["stage"], d["probability"]) == ("proposal", 50)
        assert _stage_changes(conn, deal_id) == []
        assert row(conn, db.contacts, contact_id)["status"] == "lead"
