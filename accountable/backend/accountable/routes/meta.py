from fastapi import APIRouter, HTTPException

from .. import config, services
from ..db import reset_db
from ..stages import ACTIVITY_TYPES, STAGES, STATUSES, USER_ACTIVITY_TYPES
from . import transaction

router = APIRouter(tags=["meta"])


@router.get("/health")
def health():
    return {"status": "ok"}


@router.get("/meta")
def meta():
    """Stages, statuses, activity types, industries in use, record counts and overdue follow-ups."""
    with transaction() as conn:
        follow_ups = services.open_follow_ups(conn)
        overdue = [f for f in follow_ups if f["group"] == "overdue"]
        return {
            "today": config.today(),
            "stages": STAGES,
            "statuses": STATUSES,
            "activity_types": [{**t, "user": t["key"] in USER_ACTIVITY_TYPES} for t in ACTIVITY_TYPES],
            "industries": services.industries(conn),
            "counts": services.counts(conn),
            "overdue": {
                "count": len(overdue),
                "oldest_date": overdue[0]["follow_up_date"] if overdue else None,
            },
        }


@router.post("/test/reseed", include_in_schema=False)
def reseed():
    """Only in test mode: put the sample data back (used by the end-to-end tests)."""
    if not config.test_mode():
        raise HTTPException(status_code=404, detail="Not Found")
    reset_db()
    return {"status": "reseeded"}
