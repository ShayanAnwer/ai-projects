"""The Accountable API."""

from contextlib import asynccontextmanager

from fastapi import FastAPI

from . import config, errors
from .db import init_db, reset_db
from .routes import api_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    if config.reseed_on_start():
        reset_db()
    else:
        init_db()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
errors.install(app)
app.include_router(api_router())
