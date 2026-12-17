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
    UsernameInput,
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

@router.get("/me")
async def me(user_id: str = Depends(get_current_user_id),
             use_case: CommunityService = Depends(service)):
    try:
        return use_case.public_member(await use_case.member(user_id), include_private=True)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/members/search")
async def search_members(q: str = Query(min_length=2, max_length=40),
                         user_id: str = Depends(get_current_user_id),
                         use_case: CommunityService = Depends(service)):
    try:
        return await use_case.search_members(user_id, q)
    except Exception as exc:
        raise translate(exc) from exc


@router.put("/me/username")
async def change_username(payload: UsernameInput, user_id: str = Depends(get_current_user_id),
                          use_case: CommunityService = Depends(service)):
    try:
        return await use_case.change_username(user_id, payload.username)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/members/{member_id}")
async def member_profile(member_id: UUID,
                         user_id: str | None = Depends(get_optional_user_id),
                         use_case: CommunityService = Depends(service)):
    try:
        return await use_case.profile_for_viewer(member_id, user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/members/{member_id}/posts")
async def member_posts(member_id: UUID, limit: int = Query(20, ge=1, le=30),
                       before: datetime | None = None,
                       user_id: str | None = Depends(get_optional_user_id),
                       use_case: CommunityService = Depends(service)):
    try:
        return await use_case.public_member_posts(member_id, user_id, limit,
                                                  before.isoformat() if before else None)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/me/saved")
async def saved_posts(limit: int = Query(20, ge=1, le=30),
                      user_id: str = Depends(get_current_user_id),
                      use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_saved_posts(user_id, limit)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/me/liked")
async def liked_posts(limit: int = Query(20, ge=1, le=30),
                      user_id: str = Depends(get_current_user_id),
                      use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_liked_posts(user_id, limit)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/me/following/posts")
async def followed_posts(limit: int = Query(20, ge=1, le=30),
                         user_id: str = Depends(get_current_user_id),
                         use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_followed_posts(user_id, limit)
    except Exception as exc:
        raise translate(exc) from exc


@router.put("/me")
async def profile(payload: ProfileInput, user_id: str = Depends(get_current_user_id),
                  use_case: CommunityService = Depends(service)):
    try:
        return await use_case.update_profile(user_id, payload.display_name, payload.bio)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/doctors")
async def doctors(user_id: str | None = Depends(get_optional_user_id),
                  use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_doctors(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.put("/members/{member_id}/follow")
async def follow(member_id: UUID, user_id: str = Depends(get_current_user_id),
                 use_case: CommunityService = Depends(service)):
    try:
        await use_case.follow(user_id, member_id, True)
        return {"following": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.delete("/members/{member_id}/follow")
async def unfollow(member_id: UUID, user_id: str = Depends(get_current_user_id),
                   use_case: CommunityService = Depends(service)):
    try:
        await use_case.follow(user_id, member_id, False)
        return {"following": False}
    except Exception as exc:
        raise translate(exc) from exc

