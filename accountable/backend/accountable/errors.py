"""Errors the services raise, and how the API turns them into responses."""

from __future__ import annotations


class ServiceError(Exception):
    status_code = 400


class NotFound(ServiceError):
    status_code = 404

    def __init__(self, kind: str):
        self.kind = kind
        super().__init__(f"{kind} not found.")


class Conflict(ServiceError):
    status_code = 409

    def __init__(self, message: str):
        super().__init__(message)


class Invalid(ServiceError):
    """A request that breaks a rule: one or more {field, message} problems."""

    status_code = 422

    def __init__(self, problems: list[dict] | str, message: str | None = None):
        if isinstance(problems, str):
            problems = [{"field": problems, "message": message or "Check this field."}]
        self.problems = problems
        super().__init__("; ".join(p["message"] for p in problems))


# ---- turning errors into responses ------------------------------------------

# When a field is missing or empty.
MISSING = {
    "name": "Enter a name.",
    "organization_id": "Choose an organization.",
    "stage": "Choose a stage.",
    "value_cents": "Enter a value.",
    "type": "Choose note, call or email.",
    "description": "Enter a description.",
    "index": "Choose a position.",
    "done": "Say whether it is done.",
}

# When a field has the wrong kind of value.
INVALID = {
    "name": "Enter a name.",
    "organization_id": "Choose an organization.",
    "contact_id": "Choose a contact.",
    "deal_id": "Choose a deal.",
    "stage": "Choose a stage.",
    "status": "Choose lead, qualified or customer.",
    "value_cents": "Enter a value of $0 or more.",
    "probability": "Enter a probability from 0 to 100.",
    "close_date": "Enter a valid date.",
    "follow_up_date": "Enter a valid date.",
    "occurred_at": "Enter a valid date and time.",
    "type": "Choose note, call or email.",
    "description": "Enter a description.",
    "index": "Position must be 0 or more.",
    "position": "Position must be 0 or more.",
    "done": "Say whether it is done.",
}


def problems_from_validation(errors: list[dict]) -> list[dict]:
    problems: list[dict] = []
    seen: set[str] = set()
    for e in errors:
        loc = [str(p) for p in e.get("loc", ()) if p != "body"]
        field = loc[0] if loc else "body"
        if field in seen:
            continue
        seen.add(field)
        kind = e.get("type", "")
        if kind == "value_error":
            message = str(e.get("msg", "")).removeprefix("Value error, ")
        elif kind == "missing" or e.get("input", "") is None:
            message = MISSING.get(field, INVALID.get(field, "Fill in this field."))
        elif field == "body":
            message = "Send the form as JSON."
        else:
            message = INVALID.get(field, "Check this field.")
        problems.append({"field": field, "message": message})
    return problems


def install(app) -> None:
    from fastapi import Request
    from fastapi.exceptions import RequestValidationError
    from fastapi.responses import JSONResponse

    @app.exception_handler(RequestValidationError)
    async def _validation(_request: Request, exc: RequestValidationError):
        return JSONResponse(status_code=422, content={"detail": problems_from_validation(list(exc.errors()))})

    @app.exception_handler(ServiceError)
    async def _service(_request: Request, exc: ServiceError):
        if isinstance(exc, Invalid):
            return JSONResponse(status_code=422, content={"detail": exc.problems})
        return JSONResponse(status_code=exc.status_code, content={"detail": str(exc)})
