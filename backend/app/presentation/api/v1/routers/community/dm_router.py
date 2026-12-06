from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, File, Query, Response, UploadFile

from app.application.services.community_dm_service import CommunityDmService
from app.application.services.community_service import CommunityService
from app.application.services.consultation_video_service import ConsultationVideoService
from app.presentation.dependencies import get_consultation_video_service
from app.presentation.patient_security import get_current_user_id, get_optional_user_id
from .shared import (
    AppointmentAction,
    AppointmentNoteInput,
    BookingInput,
    CommentEditInput,
    CommentInput,
    DmDecisionInput,
    DmMessageInput,
    DmStartInput,
    DoctorInput,
    DoctorStatusInput,
    MediaConfirmInput,
    MediaUploadInput,
    PostInput,
    ProfileInput,
    ReportInput,
    ReportReviewInput,
    ReviewInput,
    SlotInput,
    clean_image,
    dm_service,
    service,
    translate,
)

router = APIRouter()

@router.get("/dm/threads")
async def dm_threads(limit: int = Query(50, ge=1, le=50), offset: int = Query(0, ge=0, le=500),
                     user_id: str = Depends(get_current_user_id),
                     use_case: CommunityDmService = Depends(dm_service)):
    try:
        return await use_case.list_threads(user_id, limit, offset)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/dm/start", status_code=201)
async def dm_start(payload: DmStartInput, user_id: str = Depends(get_current_user_id),
                   use_case: CommunityDmService = Depends(dm_service)):
    try:
        return await use_case.start(user_id, payload.member_id, payload.body, payload.client_nonce)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/dm/with/{member_id}")
async def dm_with(member_id: UUID, user_id: str = Depends(get_current_user_id),
                  use_case: CommunityDmService = Depends(dm_service)):
    try:
        return {"thread": await use_case.find_with(user_id, member_id)}
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/dm/threads/{thread_id}")
async def dm_thread(thread_id: UUID, user_id: str = Depends(get_current_user_id),
                    use_case: CommunityDmService = Depends(dm_service)):
    try:
        return await use_case.get_thread(user_id, thread_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/dm/threads/{thread_id}/messages")
async def dm_messages(thread_id: UUID, limit: int = Query(50, ge=1, le=50),
                      before: datetime | None = None,
                      user_id: str = Depends(get_current_user_id),
                      use_case: CommunityDmService = Depends(dm_service)):
    try:
        return await use_case.list_messages(user_id, thread_id,
                                            before.isoformat() if before else None, limit)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/dm/threads/{thread_id}/messages", status_code=201)
async def dm_send(thread_id: UUID, payload: DmMessageInput,
                  user_id: str = Depends(get_current_user_id),
                  use_case: CommunityDmService = Depends(dm_service)):
    try:
        return await use_case.send(user_id, thread_id, payload.body, payload.client_nonce)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/dm/threads/{thread_id}/decision")
async def dm_decide(thread_id: UUID, payload: DmDecisionInput,
                    user_id: str = Depends(get_current_user_id),
                    use_case: CommunityDmService = Depends(dm_service)):
    try:
        return await use_case.decide(user_id, thread_id, payload.accept)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/dm/threads/{thread_id}/read")
async def dm_read(thread_id: UUID, user_id: str = Depends(get_current_user_id),
                  use_case: CommunityDmService = Depends(dm_service)):
    try:
        await use_case.mark_read(user_id, thread_id)
        return {"read": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.put("/dm/blocks/{member_id}")
async def dm_block(member_id: UUID, user_id: str = Depends(get_current_user_id),
                   use_case: CommunityDmService = Depends(dm_service)):
    try:
        await use_case.set_block(user_id, member_id, True)
        return {"blocked": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.delete("/dm/blocks/{member_id}")
async def dm_unblock(member_id: UUID, user_id: str = Depends(get_current_user_id),
                     use_case: CommunityDmService = Depends(dm_service)):
    try:
        await use_case.set_block(user_id, member_id, False)
        return {"blocked": False}
    except Exception as exc:
        raise translate(exc) from exc

