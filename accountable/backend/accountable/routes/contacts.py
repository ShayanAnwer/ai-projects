from fastapi import APIRouter, Response

from .. import services
from ..schemas import ActivityOut, ContactIn, ContactOut
from . import transaction

router = APIRouter(prefix="/contacts", tags=["contacts"])


@router.get("", response_model=list[ContactOut])
def list_contacts():
    with transaction() as conn:
        return services.list_contacts(conn)


@router.post("", response_model=ContactOut, status_code=201)
def create_contact(body: ContactIn):
    with transaction() as conn:
        new_id = services.create_contact(conn, body.model_dump())
        return services.get_contact(conn, new_id)


@router.get("/{contact_id}", response_model=ContactOut)
def get_contact(contact_id: int):
    with transaction() as conn:
        return services.get_contact(conn, contact_id)


@router.put("/{contact_id}", response_model=ContactOut)
def update_contact(contact_id: int, body: ContactIn):
    with transaction() as conn:
        services.update_contact(conn, contact_id, body.model_dump())
        return services.get_contact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int):
    with transaction() as conn:
        services.delete_contact(conn, contact_id)
    return Response(status_code=204)


@router.get("/{contact_id}/delete-impact")
def delete_impact(contact_id: int):
    with transaction() as conn:
        return services.contact_delete_impact(conn, contact_id)


@router.get("/{contact_id}/timeline", response_model=list[ActivityOut])
def timeline(contact_id: int):
    with transaction() as conn:
        return services.contact_timeline(conn, contact_id)
