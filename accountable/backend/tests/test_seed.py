import itertools
from collections import Counter

from accountable import config, db, services
from accountable.db import activities, contacts, deals, organizations
from sqlalchemy import select

from .conftest import TODAY


def _all(conn, table):
    return [dict(r) for r in conn.execute(select(table).order_by(table.c.id)).mappings()]


def _dump(engine):
    with engine.connect() as conn:
        return {t.name: _all(conn, t) for t in (organizations, contacts, deals, activities)}


def test_counts(seeded_engine):
    with seeded_engine.connect() as conn:
        assert len(_all(conn, organizations)) == 10
        assert len(_all(conn, contacts)) == 25
        assert len(_all(conn, deals)) == 25
        user_activities = [a for a in _all(conn, activities) if a["type"] != "stage_change"]
        assert 45 <= len(user_activities) <= 55


def test_every_stage_and_status(seeded_engine):
    with seeded_engine.connect() as conn:
        stages = Counter(d["stage"] for d in _all(conn, deals))
        statuses = Counter(c["status"] for c in _all(conn, contacts))
    assert stages == {"new": 4, "qualified": 4, "proposal": 4, "negotiation": 3, "won": 6, "lost": 4}
    assert statuses == {"lead": 9, "qualified": 7, "customer": 9}


def test_late_deals_and_close_dates(seeded_engine):
    with seeded_engine.connect() as conn:
        listed = services.list_deals(conn)
    assert sum(d["late"] for d in listed) == 3
    for d in listed:
        assert 300_000 <= d["value_cents"] <= 12_000_000
        if d["open"] and not d["late"]:
            assert 0 <= (d["close_date"] - TODAY).days <= 92
    won_months = {d["close_date"].strftime("%Y-%m") for d in listed if d["stage"] == "won"}
    assert len(won_months) >= 4
    assert all((TODAY - d["close_date"]).days <= 190 for d in listed if d["stage"] == "won")


def test_follow_ups(seeded_engine):
    with seeded_engine.connect() as conn:
        open_ = services.open_follow_ups(conn)
        done = [a for a in _all(conn, activities) if a["follow_up_date"] and a["done"]]
    groups = Counter(f["group"] for f in open_)
    assert len(open_) == 8
    assert groups["overdue"] == 3
    assert groups["today"] + groups["next_7_days"] == 2
    assert groups["later"] == 3
    assert len(done) >= 3


def test_contacts_with_no_organization(seeded_engine):
    with seeded_engine.connect() as conn:
        assert sum(c["organization_id"] is None for c in _all(conn, contacts)) == 2


def test_won_deal_contacts_are_customers(seeded_engine):
    with seeded_engine.connect() as conn:
        by_id = {c["id"]: c for c in _all(conn, contacts)}
        for d in _all(conn, deals):
            if d["stage"] == "won" and d["contact_id"]:
                assert by_id[d["contact_id"]]["status"] == "customer"


def test_stage_history_ends_at_the_current_stage(seeded_engine):
    with seeded_engine.connect() as conn:
        histories = services._stage_histories(conn)
        all_deals = _all(conn, deals)
    with_history = 0
    for d in all_deals:
        history = histories.get(d["id"], [])
        if history:
            with_history += 1
            assert history[-1][2] == d["stage"]
            for (_, _, to_stage), (_, from_stage, _) in itertools.pairwise(history):
                assert to_stage == from_stage
            if d["stage"] in ("won", "lost"):
                assert history[-1][0].date() == d["close_date"]
        elif d["stage"] in ("won", "lost"):
            raise AssertionError(f"closed deal {d['name']} has no history")
    # Deals still in the stage they were created at have nothing to record.
    assert with_history >= 15


def test_nothing_in_the_future(seeded_engine):
    with seeded_engine.connect() as conn:
        for a in _all(conn, activities):
            assert a["occurred_at"].date() <= TODAY


def test_same_output_for_the_same_date(seeded_engine, tmp_path, monkeypatch):
    first = _dump(seeded_engine)
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "second.db"))
    db.init_db()
    assert _dump(db.get_engine()) == first


def test_dates_follow_today(seeded_engine, tmp_path, monkeypatch):
    first = _dump(seeded_engine)
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "later.db"))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", "2027-03-15")
    db.init_db()
    with db.get_engine().connect() as conn:
        assert sum(d["late"] for d in services.list_deals(conn)) == 3
    assert _dump(db.get_engine())["deals"][0]["close_date"] != first["deals"][0]["close_date"]


def test_reseed_replaces_the_data(seeded_engine):
    with seeded_engine.begin() as conn:
        services.create_organization(conn, {"name": "Added by hand"})
        services.delete_deal(conn, _all(conn, deals)[0]["id"])
    db.reset_db()
    with seeded_engine.connect() as conn:
        assert len(_all(conn, organizations)) == 10
        assert len(_all(conn, deals)) == 25
        assert "Added by hand" not in {o["name"] for o in _all(conn, organizations)}


def test_seed_command(monkeypatch, capsys):
    from accountable import seed

    seed.main()
    assert config.db_path().exists()
    with db.get_engine().connect() as conn:
        assert len(_all(conn, deals)) == 25
    assert "Sample data loaded" in capsys.readouterr().out
