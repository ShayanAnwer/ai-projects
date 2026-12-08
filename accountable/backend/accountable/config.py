"""Settings read from the environment.

ACCOUNTABLE_DB_PATH   where the SQLite file lives (default backend/data/accountable.db)
ACCOUNTABLE_TODAY     fixes "today" (YYYY-MM-DD), used by the tests
ACCOUNTABLE_TEST_MODE turns on the test-only reseed endpoint
"""

from __future__ import annotations

import os
from datetime import date, datetime, timezone
from pathlib import Path

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "accountable.db"


def db_path() -> Path:
    value = os.environ.get("ACCOUNTABLE_DB_PATH")
    return Path(value) if value else DEFAULT_DB_PATH


def today() -> date:
    """The local date of the computer running Accountable (concern 10)."""
    value = os.environ.get("ACCOUNTABLE_TODAY")
    if value:
        return date.fromisoformat(value)
    return date.today()


def now() -> datetime:
    """Local date and time, with no time zone, to the second.

    When ACCOUNTABLE_TODAY is set, the date is fixed and the time of day is the
    real one, so new entries still sort newest first.
    """
    real = datetime.now().replace(microsecond=0)
    if os.environ.get("ACCOUNTABLE_TODAY"):
        return datetime.combine(today(), real.time())
    return real


def utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None, microsecond=0)


def test_mode() -> bool:
    return os.environ.get("ACCOUNTABLE_TEST_MODE") == "1"


def reseed_on_start() -> bool:
    return os.environ.get("ACCOUNTABLE_RESEED_ON_START") == "1"
