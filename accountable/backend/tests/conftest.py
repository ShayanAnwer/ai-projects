"""Every test gets its own empty database in a temp folder and a fixed today."""

from __future__ import annotations

from datetime import date

import pytest
from sqlalchemy import select

from accountable import db, services

TODAY = date(2026, 12, 10)


@pytest.fixture(autouse=True)
def isolated_env(tmp_path, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "test.db"))
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY.isoformat())
    monkeypatch.delenv("ACCOUNTABLE_TEST_MODE", raising=False)
    monkeypatch.delenv("ACCOUNTABLE_RESEED_ON_START", raising=False)
    yield
    db.dispose_engines()


@pytest.fixture
def engine():
    """An empty database with the schema and no sample data."""
    e = db.get_engine()
    db.metadata.create_all(e)
    return e


@pytest.fixture
def conn(engine):
    with engine.begin() as c:
        yield c


@pytest.fixture
def seeded_engine():
    db.init_db()
    return db.get_engine()


@pytest.fixture
def client(engine):
    from fastapi.testclient import TestClient

    from accountable.main import app

    with TestClient(app) as c:
        yield c


@pytest.fixture
def seeded_client(seeded_engine):
    from fastapi.testclient import TestClient

    from accountable.main import app

    with TestClient(app) as c:
        yield c


# ---- factories -----------------------------------------------------------


def make_org(conn, name="Acme", **kw):
    return services.create_organization(conn, {"name": name, **kw})


def make_contact(conn, name="Ada Lovelace", **kw):
    kw.setdefault("status", "lead")
    return services.create_contact(conn, {"name": name, **kw})


def make_deal(conn, name="Acme renewal", organization_id=None, **kw):
    if organization_id is None:
        organization_id = make_org(conn, f"Org for {name}")
    kw.setdefault("stage", "new")
    kw.setdefault("value_cents", 1_000_000)
    return services.create_deal(conn, {"name": name, "organization_id": organization_id, **kw})


def make_activity(conn, **kw):
    kw.setdefault("type", "note")
    kw.setdefault("description", "Something happened")
    return services.create_activity(conn, kw)


def row(conn, table, record_id):
    r = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    return dict(r) if r else None


def column(conn, stage):
    """Deal ids in a board column, in order, with their positions."""
    rows = conn.execute(
        select(db.deals.c.id, db.deals.c.position).where(db.deals.c.stage == stage).order_by(db.deals.c.position)
    ).all()
    return [r.id for r in rows], [r.position for r in rows]
