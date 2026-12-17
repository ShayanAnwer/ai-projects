"""Request and response models. Validators give plain-words messages."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Annotated, Literal
from urllib.parse import urlparse

from email_validator import EmailNotValidError, validate_email
from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, Field

NAME_MAX = 200

# ---- reusable field types -------------------------------------------------


def _strip(value):
    return value.strip() if isinstance(value, str) else value


def _blank_to_none(value):
    value = _strip(value)
    return None if value == "" else value


def _required_name(value: str) -> str:
    if not value:
        raise ValueError("Enter a name.")
    if len(value) > NAME_MAX:
        raise ValueError(f"Keep the name to {NAME_MAX} characters or fewer.")
    return value


def _required_description(value: str) -> str:
    if not value:
        raise ValueError("Enter a description.")
    return value


def _email(value: str | None) -> str | None:
    if value is None:
        return None
    try:
        return validate_email(value, check_deliverability=False).normalized
    except EmailNotValidError:
        raise ValueError("Enter a valid email address, like name@example.com.") from None


_HOST = re.compile(r"^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$", re.IGNORECASE)


def _website(value: str | None) -> str | None:
    if value is None:
        return None
    url = value if re.match(r"^[a-z][a-z0-9+.-]*://", value, re.IGNORECASE) else f"https://{value}"
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https") or not parsed.hostname or not _HOST.match(parsed.hostname) or " " in url:
        raise ValueError("Enter a valid website, like example.com.")
    if len(url) > 500:
        raise ValueError("Keep the website to 500 characters or fewer.")
    return url


def _short(limit: int, what: str):
    def check(value: str | None) -> str | None:
        if value is not None and len(value) > limit:
            raise ValueError(f"Keep the {what} to {limit} characters or fewer.")
        return value

    return check


Name = Annotated[str, BeforeValidator(_strip), AfterValidator(_required_name)]
OptionalText = Annotated[str | None, BeforeValidator(_blank_to_none)]
Email = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_email)]
Website = Annotated[str | None, BeforeValidator(_blank_to_none), AfterValidator(_website)]
Description = Annotated[str, BeforeValidator(_strip), AfterValidator(_required_description)]

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
UserActivityType = Literal["note", "call", "email"]
ActivityType = Literal["note", "call", "email", "stage_change"]


class In(BaseModel):
    model_config = ConfigDict(extra="ignore")


# ---- requests ----------------------------------------------------------------


class OrganizationIn(In):
    name: Name
    website: Website = None
    industry: Annotated[OptionalText, AfterValidator(_short(100, "industry"))] = None
    notes: OptionalText = None


class ContactIn(In):
    name: Name
    email: Email = None
    phone: Annotated[OptionalText, AfterValidator(_short(50, "phone number"))] = None
    job_title: Annotated[OptionalText, AfterValidator(_short(200, "job title"))] = None
    organization_id: int | None = None
    status: Status = "lead"


class DealIn(In):
    name: Name
    organization_id: int
    contact_id: int | None = None
    stage: Stage
    value_cents: int = Field(ge=0, le=100_000_000_000)
    probability: int | None = Field(default=None, ge=0, le=100)
    close_date: date | None = None
    position: int | None = Field(default=None, ge=0)


class MoveIn(In):
    stage: Stage
    index: int = Field(ge=0)


class ActivityIn(In):
    type: UserActivityType
    contact_id: int | None = None
    deal_id: int | None = None
    description: Description
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False


class ActivityUpdate(In):
    type: UserActivityType
    description: Description
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None


class DoneIn(In):
    done: bool


# ---- responses ---------------------------------------------------------------


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class OrganizationOut(Out):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    deal_count: int
    open_deal_count: int
    open_pipeline_cents: int
    created_at: datetime
    updated_at: datetime


class ContactOut(Out):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status
    deal_count: int
    created_at: datetime
    updated_at: datetime


class DealOut(Out):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: Stage
    value_cents: int
    probability: int
    expected_cents: int
    close_date: date | None
    position: int
    open: bool
    late: bool
    created_at: datetime
    updated_at: datetime


class ActivityOut(Out):
    id: int
    type: ActivityType
    description: str
    occurred_at: datetime
    follow_up_date: date | None
    done: bool
    from_stage: Stage | None
    to_stage: Stage | None
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None
    deal_contact_id: int | None
    deal_contact_name: str | None
    created_at: datetime
    updated_at: datetime


class FollowUpOut(ActivityOut):
    group: Literal["overdue", "today", "next_7_days", "later"]
    days_late: int
