"""One router per resource, all mounted under /api."""

from contextlib import contextmanager

from fastapi import APIRouter

from ..db import get_engine


@contextmanager
def transaction():
    """One request, one transaction: everything in it is saved, or nothing is."""
    with get_engine().begin() as conn:
        yield conn


def api_router() -> APIRouter:
    from . import activities, contacts, dashboard, deals, meta, organizations

    router = APIRouter(prefix="/api")
    for module in (meta, organizations, contacts, deals, activities, dashboard):
        router.include_router(module.router)
    return router
