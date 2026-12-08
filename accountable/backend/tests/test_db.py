from datetime import datetime

import pytest
from sqlalchemy import insert, inspect, text
from sqlalchemy.exc import IntegrityError

from accountable import config, db

from .conftest import make_contact, make_deal


def test_schema_created_on_a_new_file():
    assert not config.db_path().exists()
    seeded = db.init_db()
    assert seeded is True
    assert config.db_path().exists()
    names = set(inspect(db.get_engine()).get_table_names())
    assert {"organizations", "contacts", "deals", "activities"} <= names


def test_existing_database_is_not_reseeded(seeded_engine):
    assert db.init_db() is False


def test_foreign_keys_are_on(conn):
    assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def _activity(**kw):
    return {"type": "note", "description": "x", "occurred_at": datetime(2026, 12, 1, 9), **kw}


def test_activity_needs_contact_or_deal_not_both(conn):
    contact_id = make_contact(conn)
    deal_id = make_deal(conn)
    with pytest.raises(IntegrityError):
        with conn.begin_nested():
            conn.execute(insert(db.activities).values(**_activity()))
    with pytest.raises(IntegrityError):
        with conn.begin_nested():
            conn.execute(insert(db.activities).values(**_activity(contact_id=contact_id, deal_id=deal_id)))
    # Exactly one is fine.
    conn.execute(insert(db.activities).values(**_activity(contact_id=contact_id)))
    conn.execute(insert(db.activities).values(**_activity(deal_id=deal_id)))


def test_foreign_key_rejects_missing_organization(conn):
    with pytest.raises(IntegrityError):
        conn.execute(insert(db.contacts).values(name="X", status="lead", organization_id=999))
