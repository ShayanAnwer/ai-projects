from fastapi import APIRouter, Response

from .. import services
from ..schemas import ActivityIn, ActivityOut, ActivityUpdate, DoneIn, FollowUpOut
from . import transaction

router = APIRouter(prefix="/activities", tags=["activities"])


@router.post("", response_model=ActivityOut, status_code=201)
def create_activity(body: ActivityIn):
    with transaction() as conn:
        new_id = services.create_activity(conn, body.model_dump())
        return services.get_activity(conn, new_id)


@router.get("/follow-ups", response_model=list[FollowUpOut])
def follow_ups():
    with transaction() as conn:
        return services.open_follow_ups(conn)


@router.get("/{activity_id}", response_model=ActivityOut)
def get_activity(activity_id: int):
    with transaction() as conn:
        return services.get_activity(conn, activity_id)


@router.put("/{activity_id}", response_model=ActivityOut)
def update_activity(activity_id: int, body: ActivityUpdate):
    with transaction() as conn:
        services.update_activity(conn, activity_id, body.model_dump())
        return services.get_activity(conn, activity_id)


@router.patch("/{activity_id}/done", response_model=ActivityOut)
def set_done(activity_id: int, body: DoneIn):
    with transaction() as conn:
        services.set_activity_done(conn, activity_id, body.done)
        return services.get_activity(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: int):
    with transaction() as conn:
        services.delete_activity(conn, activity_id)
    return Response(status_code=204)
