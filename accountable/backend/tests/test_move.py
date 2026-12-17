import pytest
from accountable import services
from accountable.db import deals
from accountable.errors import Invalid, NotFound

from .conftest import column, make_deal, make_org, row


@pytest.fixture
def board(conn):
    """Proposal column [p1, p2, p3], Negotiation column [n1, n2], Won empty."""
    org = make_org(conn)
    ids = {}
    for name in ("p3", "p2", "p1"):
        ids[name] = make_deal(conn, name, organization_id=org, stage="proposal")
    for name in ("n2", "n1"):
        ids[name] = make_deal(conn, name, organization_id=org, stage="negotiation")
    assert column(conn, "proposal")[0] == [ids["p1"], ids["p2"], ids["p3"]]
    return ids


def _names(conn, ids, stage):
    by_id = {v: k for k, v in ids.items()}
    order, positions = column(conn, stage)
    assert positions == list(range(len(order))), "positions must be 0..n-1 with no gaps"
    return [by_id[i] for i in order]


@pytest.mark.parametrize(
    "index,expected",
    [(0, ["p2", "n1", "n2"]), (1, ["n1", "p2", "n2"]), (2, ["n1", "n2", "p2"]), (99, ["n1", "n2", "p2"])],
)
def test_move_to_another_column(conn, board, index, expected):
    services.move_deal(conn, board["p2"], "negotiation", index)
    assert _names(conn, board, "negotiation") == expected
    assert _names(conn, board, "proposal") == ["p1", "p3"]
    assert row(conn, deals, board["p2"])["stage"] == "negotiation"


def test_move_into_an_empty_column(conn, board):
    services.move_deal(conn, board["p1"], "won", 0)
    assert _names(conn, board, "won") == ["p1"]
    assert _names(conn, board, "proposal") == ["p2", "p3"]


def test_reorder_down_within_a_column(conn, board):
    services.move_deal(conn, board["p1"], "proposal", 2)
    assert _names(conn, board, "proposal") == ["p2", "p3", "p1"]


def test_reorder_up_within_a_column(conn, board):
    services.move_deal(conn, board["p3"], "proposal", 0)
    assert _names(conn, board, "proposal") == ["p3", "p1", "p2"]


def test_reorder_within_a_column_adds_no_stage_change(conn, board):
    services.move_deal(conn, board["p3"], "proposal", 0)
    assert services.deal_timeline(conn, board["p3"]) == []


def test_move_a_deal_with_no_organization(conn, board):
    org_id = row(conn, deals, board["p1"])["organization_id"]
    services.delete_organization(conn, org_id)
    services.move_deal(conn, board["p1"], "negotiation", 1)
    d = row(conn, deals, board["p1"])
    assert (d["stage"], d["organization_id"]) == ("negotiation", None)


def test_unknown_stage_rejected(conn, board):
    with pytest.raises(Invalid) as e:
        services.move_deal(conn, board["p1"], "archived", 0)
    assert e.value.problems[0]["field"] == "stage"


def test_negative_index_rejected(conn, board):
    with pytest.raises(Invalid):
        services.move_deal(conn, board["p1"], "proposal", -1)


def test_unknown_deal_rejected(conn, board):
    with pytest.raises(NotFound):
        services.move_deal(conn, 999, "proposal", 0)
