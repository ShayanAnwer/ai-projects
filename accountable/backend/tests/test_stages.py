from accountable import stages


def test_usual_probabilities():
    assert {s: stages.usual_probability(s) for s in stages.STAGE_KEYS} == {
        "new": 10,
        "qualified": 25,
        "proposal": 50,
        "negotiation": 75,
        "won": 100,
        "lost": 0,
    }


def test_open_and_closed_stages():
    assert stages.OPEN_STAGES == ["new", "qualified", "proposal", "negotiation"]
    assert stages.CLOSED_STAGES == ["won", "lost"]
    assert all(stages.is_open(s) for s in stages.OPEN_STAGES)
    assert not stages.is_open("won") and not stages.is_open("lost")


def test_labels_and_order():
    assert [stages.label(s) for s in stages.STAGE_KEYS] == [
        "New",
        "Qualified",
        "Proposal",
        "Negotiation",
        "Won",
        "Lost",
    ]
    assert stages.order("new") < stages.order("negotiation") < stages.order("won")
    assert stages.USER_ACTIVITY_TYPES == ["note", "call", "email"]
