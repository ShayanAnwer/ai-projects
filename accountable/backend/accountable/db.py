"""Database engine and tables (SQLAlchemy Core)."""

from __future__ import annotations

from pathlib import Path

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
)
from sqlalchemy.engine import Engine

from . import config
from .stages import ACTIVITY_TYPE_KEYS, STAGE_KEYS, STATUS_KEYS

metadata = MetaData()


def _enum(values: list[str], name: str) -> Enum:
    return Enum(*values, name=name, native_enum=False, create_constraint=True, validate_strings=True)


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False, default=config.utcnow),
        Column("updated_at", DateTime, nullable=False, default=config.utcnow, onupdate=config.utcnow),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("website", String(500)),
    Column("industry", String(100)),
    Column("notes", Text),
    *_timestamps(),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("email", String(320)),
    Column("phone", String(50)),
    Column("job_title", String(200)),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    Column("status", _enum(STATUS_KEYS, "contact_status"), nullable=False, default="lead"),
    *_timestamps(),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(200), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    Column("stage", _enum(STAGE_KEYS, "deal_stage"), nullable=False),
    Column("value_cents", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Integer, nullable=False, default=0),
    *_timestamps(),
    CheckConstraint("value_cents >= 0", name="deal_value_not_negative"),
    CheckConstraint("probability >= 0 AND probability <= 100", name="deal_probability_range"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", _enum(ACTIVITY_TYPE_KEYS, "activity_type"), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("from_stage", _enum(STAGE_KEYS, "activity_from_stage")),
    Column("to_stage", _enum(STAGE_KEYS, "activity_to_stage")),
    *_timestamps(),
    CheckConstraint(
        "(contact_id IS NULL) <> (deal_id IS NULL)",
        name="activity_for_contact_or_deal",
    ),
)


@event.listens_for(Engine, "connect")
def _sqlite_pragmas(dbapi_connection, _record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


_engines: dict[str, Engine] = {}


def get_engine() -> Engine:
    """One engine per database path (tests switch paths between tests)."""
    path = config.db_path()
    key = str(path)
    if key not in _engines:
        path.parent.mkdir(parents=True, exist_ok=True)
        _engines[key] = create_engine(f"sqlite:///{path}")
    return _engines[key]


def dispose_engines() -> None:
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()


def init_db() -> bool:
    """Create the schema; seed with sample data when the database is new.

    Returns True when it seeded.
    """
    path: Path = config.db_path()
    is_new = not path.exists() or path.stat().st_size == 0
    engine = get_engine()
    metadata.create_all(engine)
    if is_new:
        from .seed import seed

        with engine.begin() as conn:
            seed(conn)
    return is_new


def reset_db() -> None:
    """Drop everything and recreate it with the sample data, in one go."""
    from .seed import seed

    engine = get_engine()
    metadata.drop_all(engine)
    metadata.create_all(engine)
    with engine.begin() as conn:
        seed(conn)
