"""Pipeline stages, contact statuses and activity types: one source for the backend."""

from __future__ import annotations

STAGES: list[dict] = [
    {"key": "new", "label": "New", "probability": 10, "open": True},
    {"key": "qualified", "label": "Qualified", "probability": 25, "open": True},
    {"key": "proposal", "label": "Proposal", "probability": 50, "open": True},
    {"key": "negotiation", "label": "Negotiation", "probability": 75, "open": True},
    {"key": "won", "label": "Won", "probability": 100, "open": False},
    {"key": "lost", "label": "Lost", "probability": 0, "open": False},
]

STAGE_KEYS: list[str] = [s["key"] for s in STAGES]
OPEN_STAGES: list[str] = [s["key"] for s in STAGES if s["open"]]
CLOSED_STAGES: list[str] = [s["key"] for s in STAGES if not s["open"]]
FUNNEL_STAGES: list[str] = OPEN_STAGES + ["won"]

_BY_KEY = {s["key"]: s for s in STAGES}

STATUSES: list[dict] = [
    {"key": "lead", "label": "Lead"},
    {"key": "qualified", "label": "Qualified"},
    {"key": "customer", "label": "Customer"},
]
STATUS_KEYS: list[str] = [s["key"] for s in STATUSES]

ACTIVITY_TYPES: list[dict] = [
    {"key": "note", "label": "Note"},
    {"key": "call", "label": "Call"},
    {"key": "email", "label": "Email"},
    {"key": "stage_change", "label": "Stage change"},
]
ACTIVITY_TYPE_KEYS: list[str] = [t["key"] for t in ACTIVITY_TYPES]
USER_ACTIVITY_TYPES: list[str] = ["note", "call", "email"]


def usual_probability(stage: str) -> int:
    return _BY_KEY[stage]["probability"]


def label(stage: str) -> str:
    return _BY_KEY[stage]["label"]


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def order(stage: str) -> int:
    return STAGE_KEYS.index(stage)
