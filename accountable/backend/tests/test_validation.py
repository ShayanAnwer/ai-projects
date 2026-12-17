"""422s name the field and say what to do, in plain words."""

import pytest


def _errors(response):
    assert response.status_code == 422, response.text
    return {e["field"]: e["message"] for e in response.json()["detail"]}


@pytest.fixture
def org_id(client):
    return client.post("/api/organizations", json={"name": "Acme"}).json()["id"]


@pytest.mark.parametrize(
    "path,body,field,message",
    [
        ("/api/organizations", {}, "name", "Enter a name."),
        ("/api/organizations", {"name": "   "}, "name", "Enter a name."),
        ("/api/organizations", {"name": None}, "name", "Enter a name."),
        ("/api/contacts", {}, "name", "Enter a name."),
        ("/api/deals", {"stage": "new", "value_cents": 0}, "name", "Enter a name."),
        ("/api/deals", {"name": "X", "stage": "new", "value_cents": 0}, "organization_id", "Choose an organization."),
        (
            "/api/deals",
            {"name": "X", "organization_id": None, "stage": "new", "value_cents": 0},
            "organization_id",
            "Choose an organization.",
        ),
        ("/api/deals", {"name": "X", "organization_id": 1, "value_cents": 0}, "stage", "Choose a stage."),
        ("/api/deals", {"name": "X", "organization_id": 1, "stage": "new"}, "value_cents", "Enter a value."),
        (
            "/api/deals",
            {"name": "X", "organization_id": 1, "stage": "new", "value_cents": -5},
            "value_cents",
            "Enter a value of $0 or more.",
        ),
        (
            "/api/deals",
            {"name": "X", "organization_id": 1, "stage": "archived", "value_cents": 0},
            "stage",
            "Choose a stage.",
        ),
        (
            "/api/deals",
            {"name": "X", "organization_id": 1, "stage": "new", "value_cents": 0, "probability": 101},
            "probability",
            "Enter a probability from 0 to 100.",
        ),
        ("/api/activities", {"contact_id": 1, "description": "x"}, "type", "Choose note, call or email."),
        ("/api/activities", {"type": "note", "contact_id": 1}, "description", "Enter a description."),
        (
            "/api/activities",
            {"type": "note", "contact_id": 1, "description": "  "},
            "description",
            "Enter a description.",
        ),
        (
            "/api/activities",
            {"type": "stage_change", "contact_id": 1, "description": "x"},
            "type",
            "Choose note, call or email.",
        ),
        (
            "/api/activities",
            {"type": "note", "contact_id": 1, "description": "x", "occurred_at": "yesterday"},
            "occurred_at",
            "Enter a valid date and time.",
        ),
    ],
)
def test_required_and_bad_fields(client, org_id, path, body, field, message):
    assert _errors(client.post(path, json=body))[field] == message


def test_every_problem_is_listed(client):
    errors = _errors(client.post("/api/deals", json={}))
    assert set(errors) == {"name", "organization_id", "stage", "value_cents"}


def test_bad_email(client):
    errors = _errors(client.post("/api/contacts", json={"name": "Ada", "email": "ada@"}))
    assert errors == {"email": "Enter a valid email address, like name@example.com."}


def test_good_email_saved_and_blank_email_is_none(client):
    assert (
        client.post("/api/contacts", json={"name": "Ada", "email": " ada@example.com "}).json()["email"]
        == "ada@example.com"
    )
    assert client.post("/api/contacts", json={"name": "Bo", "email": ""}).json()["email"] is None


@pytest.mark.parametrize("website", ["not a website", "http://", "ftp://example.com", "example"])
def test_bad_website(client, website):
    assert _errors(client.post("/api/organizations", json={"name": "Acme", "website": website})) == {
        "website": "Enter a valid website, like example.com."
    }


@pytest.mark.parametrize(
    "given,saved",
    [
        ("example.com", "https://example.com"),
        ("http://example.com/about", "http://example.com/about"),
        ("www.acme.co.uk", "https://www.acme.co.uk"),
    ],
)
def test_website_gets_a_scheme(client, given, saved):
    assert client.post("/api/organizations", json={"name": "Acme", "website": given}).json()["website"] == saved


def test_over_long_name(client):
    assert _errors(client.post("/api/organizations", json={"name": "x" * 201})) == {
        "name": "Keep the name to 200 characters or fewer."
    }
    assert client.post("/api/organizations", json={"name": "x" * 200}).status_code == 201


def test_names_are_trimmed(client):
    assert client.post("/api/organizations", json={"name": "  Acme  "}).json()["name"] == "Acme"


def test_bad_status(client):
    assert _errors(client.post("/api/contacts", json={"name": "Ada", "status": "vip"})) == {
        "status": "Choose lead, qualified or customer."
    }


def test_organization_that_no_longer_exists(client):
    errors = _errors(
        client.post("/api/deals", json={"name": "X", "organization_id": 999, "stage": "new", "value_cents": 0})
    )
    assert errors == {"organization_id": "That organization no longer exists. Choose another."}


def test_activity_needs_a_contact_or_deal(client):
    errors = _errors(client.post("/api/activities", json={"type": "note", "description": "x"}))
    assert errors == {"for": "Choose one contact or one deal."}


def test_invalid_json_body(client):
    r = client.post("/api/organizations", content="{not json", headers={"content-type": "application/json"})
    assert r.status_code == 422
