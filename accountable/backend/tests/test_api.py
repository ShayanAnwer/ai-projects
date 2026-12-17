"""Every route in spec section 4 responds with the right shape and status."""

from datetime import date

import pytest


@pytest.fixture
def ids(client):
    org = client.post(
        "/api/organizations", json={"name": "Northwind", "industry": "Retail", "website": "northwind.com"}
    ).json()
    contact = client.post(
        "/api/contacts", json={"name": "Maria", "email": "maria@northwind.com", "organization_id": org["id"]}
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Loyalty",
            "organization_id": org["id"],
            "contact_id": contact["id"],
            "stage": "proposal",
            "value_cents": 1_800_000,
            "close_date": "2026-12-05",
        },
    ).json()
    return {"org": org["id"], "contact": contact["id"], "deal": deal["id"]}


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_meta(seeded_client):
    m = seeded_client.get("/api/meta").json()
    assert [s["key"] for s in m["stages"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert m["stages"][2] == {"key": "proposal", "label": "Proposal", "probability": 50, "open": True}
    assert [s["key"] for s in m["statuses"]] == ["lead", "qualified", "customer"]
    assert [t["key"] for t in m["activity_types"] if t["user"]] == ["note", "call", "email"]
    assert "Retail" in m["industries"]
    assert m["counts"] == {"organizations": 10, "contacts": 25, "deals": 25}
    assert m["overdue"]["count"] == 3
    assert m["today"] == "2026-12-10"


def test_organizations_crud(client, ids):
    listed = client.get("/api/organizations").json()
    assert listed[0]["name"] == "Northwind"
    assert (
        listed[0]["contact_count"],
        listed[0]["deal_count"],
        listed[0]["open_deal_count"],
        listed[0]["open_pipeline_cents"],
    ) == (1, 1, 1, 1_800_000)
    r = client.put(f"/api/organizations/{ids['org']}", json={"name": "Northwind Traders", "notes": "Big"})
    assert r.status_code == 200 and r.json()["name"] == "Northwind Traders" and r.json()["website"] is None
    assert client.get(f"/api/organizations/{ids['org']}").json()["notes"] == "Big"
    assert client.get(f"/api/organizations/{ids['org']}/delete-impact").json() == {"contacts": 1, "deals": 1}
    assert client.get(f"/api/organizations/{ids['org']}/timeline").status_code == 200
    assert client.delete(f"/api/organizations/{ids['org']}").status_code == 204
    assert client.get(f"/api/organizations/{ids['org']}").status_code == 404
    assert client.get(f"/api/deals/{ids['deal']}").json()["organization_id"] is None


def test_contacts_crud(client, ids):
    listed = client.get("/api/contacts").json()
    assert (
        listed[0]["organization_name"] == "Northwind" and listed[0]["status"] == "lead" and listed[0]["deal_count"] == 1
    )
    r = client.put(
        f"/api/contacts/{ids['contact']}",
        json={"name": "Maria Alvarez", "status": "qualified", "organization_id": ids["org"]},
    )
    assert r.json()["status"] == "qualified"
    client.post("/api/activities", json={"type": "call", "contact_id": ids["contact"], "description": "Intro"})
    assert client.get(f"/api/contacts/{ids['contact']}/delete-impact").json() == {"activities": 1, "deals": 1}
    assert len(client.get(f"/api/contacts/{ids['contact']}/timeline").json()) == 1
    assert client.delete(f"/api/contacts/{ids['contact']}").status_code == 204
    assert client.get(f"/api/deals/{ids['deal']}").json()["contact_id"] is None


def test_deals_crud_and_move(client, ids):
    deal = client.get(f"/api/deals/{ids['deal']}").json()
    assert deal["organization_name"] == "Northwind" and deal["contact_name"] == "Maria"
    assert deal["late"] is True and deal["expected_cents"] == 900_000 and deal["probability"] == 50
    assert client.get("/api/deals").json()[0]["id"] == ids["deal"]
    body = {
        "name": "Loyalty programme",
        "organization_id": ids["org"],
        "contact_id": ids["contact"],
        "stage": "proposal",
        "value_cents": 2_000_000,
        "probability": 60,
    }
    assert client.put(f"/api/deals/{ids['deal']}", json=body).json()["probability"] == 60
    moved = client.post(f"/api/deals/{ids['deal']}/move", json={"stage": "won", "index": 0}).json()
    assert (moved["stage"], moved["probability"], moved["close_date"], moved["late"]) == (
        "won",
        100,
        "2026-12-10",
        False,
    )
    assert client.get(f"/api/contacts/{ids['contact']}").json()["status"] == "customer"
    timeline = client.get(f"/api/deals/{ids['deal']}/timeline").json()
    assert timeline[0]["description"] == "Moved from Proposal to Won"
    assert client.get(f"/api/deals/{ids['deal']}/delete-impact").json() == {"activities": 1}
    assert client.post(f"/api/deals/{ids['deal']}/move", json={"stage": "nope", "index": 0}).status_code == 422
    assert client.post("/api/deals/999/move", json={"stage": "won", "index": 0}).status_code == 404
    assert client.delete(f"/api/deals/{ids['deal']}").status_code == 204
    assert client.get(f"/api/deals/{ids['deal']}").status_code == 404


def test_activities(client, ids):
    r = client.post(
        "/api/activities",
        json={"type": "email", "deal_id": ids["deal"], "description": "Sent quote", "follow_up_date": "2026-12-08"},
    )
    assert r.status_code == 201
    a = r.json()
    assert (a["deal_name"], a["deal_contact_name"], a["done"]) == ("Loyalty", "Maria", False)
    assert a["occurred_at"].startswith("2026-12-10T")
    follow_ups = client.get("/api/activities/follow-ups").json()
    assert follow_ups[0]["group"] == "overdue" and follow_ups[0]["days_late"] == 2
    edited = client.put(
        f"/api/activities/{a['id']}",
        json={
            "type": "call",
            "description": "Called",
            "occurred_at": "2026-12-09T14:30:00",
            "follow_up_date": "2026-12-08",
        },
    ).json()
    assert (edited["type"], edited["occurred_at"], edited["deal_id"]) == ("call", "2026-12-09T14:30:00", ids["deal"])
    assert client.patch(f"/api/activities/{a['id']}/done", json={"done": True}).json()["done"] is True
    assert client.get("/api/activities/follow-ups").json() == []
    # The deal's activity is on its main contact's timeline too.
    assert a["id"] in [e["id"] for e in client.get(f"/api/contacts/{ids['contact']}/timeline").json()]
    assert client.delete(f"/api/activities/{a['id']}").status_code == 204
    assert client.get(f"/api/activities/{a['id']}").status_code == 404


def test_stage_change_activity_is_409(client, ids):
    client.post(f"/api/deals/{ids['deal']}/move", json={"stage": "negotiation", "index": 0})
    change = client.get(f"/api/deals/{ids['deal']}/timeline").json()[0]
    assert change["type"] == "stage_change"
    r = client.put(f"/api/activities/{change['id']}", json={"type": "note", "description": "x"})
    assert r.status_code == 409 and "can't be changed" in r.json()["detail"]
    assert client.delete(f"/api/activities/{change['id']}").status_code == 409
    assert client.patch(f"/api/activities/{change['id']}/done", json={"done": True}).status_code == 409


@pytest.mark.parametrize(
    "method,path",
    [
        ("get", "/api/organizations/999"),
        ("put", "/api/organizations/999"),
        ("delete", "/api/organizations/999"),
        ("get", "/api/organizations/999/timeline"),
        ("get", "/api/organizations/999/delete-impact"),
        ("get", "/api/contacts/999"),
        ("put", "/api/contacts/999"),
        ("delete", "/api/contacts/999"),
        ("get", "/api/contacts/999/timeline"),
        ("get", "/api/contacts/999/delete-impact"),
        ("get", "/api/deals/999"),
        ("delete", "/api/deals/999"),
        ("get", "/api/deals/999/timeline"),
        ("get", "/api/deals/999/delete-impact"),
        ("delete", "/api/activities/999"),
    ],
)
def test_404_for_a_missing_record(client, method, path):
    body = {"json": {"name": "X"}} if method == "put" else {}
    r = getattr(client, method)(path, **body)
    assert r.status_code == 404
    assert r.json()["detail"].endswith("not found.")


def test_put_deal_404(client, ids):
    body = {"name": "X", "organization_id": ids["org"], "stage": "new", "value_cents": 0}
    assert client.put("/api/deals/999", json=body).status_code == 404
    assert client.put("/api/activities/999", json={"type": "note", "description": "x"}).status_code == 404
    assert client.patch("/api/activities/999/done", json={"done": True}).status_code == 404


def test_dashboard_shape(seeded_client):
    f = seeded_client.get("/api/dashboard").json()
    assert set(f) >= {
        "today",
        "months",
        "this_month",
        "last_month",
        "revenue_change_pct",
        "won_count_change",
        "open_pipeline",
        "by_stage",
        "late",
        "funnel",
        "follow_ups",
        "recent_activity",
    }
    assert len(f["months"]) == 12
    assert f["this_month"]["won_cents"] == 4_850_000 and f["this_month"]["won_count"] == 2
    assert f["revenue_change_pct"] == 28
    assert f["open_pipeline"]["count"] == 15
    assert f["late"]["count"] == 3
    assert len(f["follow_ups"]["overdue"]) == 3
    assert len(f["recent_activity"]) == 15


def test_reseed_endpoint_only_in_test_mode(seeded_client, monkeypatch):
    assert seeded_client.post("/api/test/reseed").status_code == 404
    monkeypatch.setenv("ACCOUNTABLE_TEST_MODE", "1")
    seeded_client.post("/api/organizations", json={"name": "Extra"})
    assert seeded_client.post("/api/test/reseed").json() == {"status": "reseeded"}
    assert len(seeded_client.get("/api/organizations").json()) == 10


def test_changes_survive_a_restart(engine):
    from accountable import db
    from accountable.main import app
    from fastapi.testclient import TestClient

    with TestClient(app) as c:
        c.post("/api/organizations", json={"name": "Kept"})
    db.dispose_engines()
    with TestClient(app) as c:
        assert [o["name"] for o in c.get("/api/organizations").json()] == ["Kept"]


def test_close_date_is_a_plain_date(client, ids):
    assert client.get(f"/api/deals/{ids['deal']}").json()["close_date"] == date(2026, 12, 5).isoformat()
