from fastapi import APIRouter, Response

from .. import services
from ..schemas import ActivityOut, OrganizationIn, OrganizationOut
from . import transaction

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("", response_model=list[OrganizationOut])
def list_organizations():
    with transaction() as conn:
        return services.list_organizations(conn)


@router.post("", response_model=OrganizationOut, status_code=201)
def create_organization(body: OrganizationIn):
    with transaction() as conn:
        new_id = services.create_organization(conn, body.model_dump())
        return services.get_organization(conn, new_id)


@router.get("/{organization_id}", response_model=OrganizationOut)
def get_organization(organization_id: int):
    with transaction() as conn:
        return services.get_organization(conn, organization_id)


@router.put("/{organization_id}", response_model=OrganizationOut)
def update_organization(organization_id: int, body: OrganizationIn):
    with transaction() as conn:
        services.update_organization(conn, organization_id, body.model_dump())
        return services.get_organization(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: int):
    with transaction() as conn:
        services.delete_organization(conn, organization_id)
    return Response(status_code=204)


@router.get("/{organization_id}/delete-impact")
def delete_impact(organization_id: int):
    with transaction() as conn:
        return services.organization_delete_impact(conn, organization_id)


@router.get("/{organization_id}/timeline", response_model=list[ActivityOut])
def timeline(organization_id: int):
    with transaction() as conn:
        return services.organization_timeline(conn, organization_id)
