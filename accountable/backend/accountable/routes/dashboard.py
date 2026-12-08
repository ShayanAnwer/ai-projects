from fastapi import APIRouter

from .. import services
from . import transaction

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def dashboard():
    with transaction() as conn:
        return services.dashboard(conn)
