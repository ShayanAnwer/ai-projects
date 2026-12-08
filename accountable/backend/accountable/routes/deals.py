from fastapi import APIRouter, Response

from .. import services
from ..schemas import ActivityOut, DealIn, DealOut, MoveIn
from . import transaction

router = APIRouter(prefix="/deals", tags=["deals"])


@router.get("", response_model=list[DealOut])
def list_deals():
    with transaction() as conn:
        return services.list_deals(conn)


@router.post("", response_model=DealOut, status_code=201)
def create_deal(body: DealIn):
    with transaction() as conn:
        new_id = services.create_deal(conn, body.model_dump())
        return services.get_deal(conn, new_id)


@router.get("/{deal_id}", response_model=DealOut)
def get_deal(deal_id: int):
    with transaction() as conn:
        return services.get_deal(conn, deal_id)


@router.put("/{deal_id}", response_model=DealOut)
def update_deal(deal_id: int, body: DealIn):
    with transaction() as conn:
        services.update_deal(conn, deal_id, body.model_dump())
        return services.get_deal(conn, deal_id)


@router.post("/{deal_id}/move", response_model=DealOut)
def move_deal(deal_id: int, body: MoveIn):
    with transaction() as conn:
        services.move_deal(conn, deal_id, body.stage, body.index)
        return services.get_deal(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: int):
    with transaction() as conn:
        services.delete_deal(conn, deal_id)
    return Response(status_code=204)


@router.get("/{deal_id}/delete-impact")
def delete_impact(deal_id: int):
    with transaction() as conn:
        return services.deal_delete_impact(conn, deal_id)


@router.get("/{deal_id}/timeline", response_model=list[ActivityOut])
def timeline(deal_id: int):
    with transaction() as conn:
        return services.deal_timeline(conn, deal_id)
