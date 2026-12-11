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

@router.get("/posts")
async def posts(limit: int = Query(20, ge=1, le=30), before: datetime | None = None,
                sort: str = Query("new", pattern="^(new|hot|top)$"),
                offset: int = Query(0, ge=0, le=100),
                q: str = Query("", max_length=100),
                user_id: str | None = Depends(get_optional_user_id),
                use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_posts(
            limit, before.isoformat() if before else None, user_id, sort=sort, offset=offset, search=q,
        )
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/posts/{post_id}")
async def get_post(post_id: UUID,
                   user_id: str | None = Depends(get_optional_user_id),
                   use_case: CommunityService = Depends(service)):
    try:
        return await use_case.get_post(post_id, user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/posts", status_code=201)
async def create_post(payload: PostInput, user_id: str = Depends(get_current_user_id),
                      use_case: CommunityService = Depends(service)):
    try:
        return await use_case.create_post(user_id, payload.caption, payload.anonymous)
    except Exception as exc:
        raise translate(exc) from exc


@router.patch("/posts/{post_id}")
async def edit_post(post_id: UUID, payload: PostInput,
                    user_id: str = Depends(get_current_user_id),
                    use_case: CommunityService = Depends(service)):
    try:
        return await use_case.edit_post(user_id, post_id, payload.caption)
    except Exception as exc:
        raise translate(exc) from exc


@router.delete("/posts/{post_id}")
async def delete_post(post_id: UUID, user_id: str = Depends(get_current_user_id),
                      use_case: CommunityService = Depends(service)):
    try:
        await use_case.delete_post(user_id, post_id)
        return {"deleted": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/posts/{post_id}/photo")
async def upload_post_photo(post_id: UUID, photo: UploadFile = File(...),
                            user_id: str = Depends(get_current_user_id),
                            use_case: CommunityService = Depends(service)):
    try:
        image_bytes = await clean_image(photo)
        return await use_case.upload_post_photo(user_id, post_id, image_bytes)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/posts/{post_id}/media/upload-url")
async def create_media_upload_url(post_id: UUID, body: MediaUploadInput,
                                  user_id: str = Depends(get_current_user_id),
                                  use_case: CommunityService = Depends(service)):
    try:
        return await use_case.create_media_upload_url(
            user_id, post_id, body.content_type, body.size_bytes)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/posts/{post_id}/media/confirm")
async def confirm_post_media(post_id: UUID, body: MediaConfirmInput,
                             user_id: str = Depends(get_current_user_id),
                             use_case: CommunityService = Depends(service)):
    try:
        return await use_case.confirm_post_media(
            user_id, post_id, body.path, body.content_type)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/posts/{post_id}/comments")
async def comments(post_id: UUID,
                   sort: str = Query("best", pattern="^(best|new)$"),
                   user_id: str | None = Depends(get_optional_user_id),
                   use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_comments(post_id, viewer_id=user_id, sort=sort)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/posts/{post_id}/comments", status_code=201)
async def comment(post_id: UUID, payload: CommentInput,
                  user_id: str = Depends(get_current_user_id),
                  use_case: CommunityService = Depends(service)):
    try:
        return await use_case.add_comment(user_id, post_id, payload.body, parent_id=payload.parent_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.patch("/comments/{comment_id}")
async def edit_comment(comment_id: UUID, payload: CommentEditInput,
                       user_id: str = Depends(get_current_user_id),
                       use_case: CommunityService = Depends(service)):
    try:
        return await use_case.edit_comment(user_id, comment_id, payload.body)
    except Exception as exc:
        raise translate(exc) from exc


@router.delete("/comments/{comment_id}")
async def delete_comment(comment_id: UUID,
                         user_id: str = Depends(get_current_user_id),
                         use_case: CommunityService = Depends(service)):
    try:
        await use_case.delete_comment(user_id, comment_id)
        return {"deleted": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.put("/comments/{comment_id}/like")
async def like_comment(comment_id: UUID,
                       user_id: str = Depends(get_current_user_id),
                       use_case: CommunityService = Depends(service)):
    try:
        await use_case.like_comment(user_id, comment_id, True)
        return {"liked": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.delete("/comments/{comment_id}/like")
async def unlike_comment(comment_id: UUID,
                         user_id: str = Depends(get_current_user_id),
                         use_case: CommunityService = Depends(service)):
    try:
        await use_case.like_comment(user_id, comment_id, False)
        return {"liked": False}
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/comments/{comment_id}/report", status_code=201)
async def report_comment(comment_id: UUID, payload: ReportInput,
                         user_id: str = Depends(get_current_user_id),
                         use_case: CommunityService = Depends(service)):
    try:
        await use_case.report_comment(user_id, comment_id, payload.reason)
        return {"reported": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.put("/posts/{post_id}/like")
async def like(post_id: UUID, user_id: str = Depends(get_current_user_id),
               use_case: CommunityService = Depends(service)):
    try:
        await use_case.like(user_id, post_id, True)
        return {"liked": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.delete("/posts/{post_id}/like")
async def unlike(post_id: UUID, user_id: str = Depends(get_current_user_id),
                 use_case: CommunityService = Depends(service)):
    try:
        await use_case.like(user_id, post_id, False)
        return {"liked": False}
    except Exception as exc:
        raise translate(exc) from exc


@router.put("/posts/{post_id}/save")
async def save_post(post_id: UUID, user_id: str = Depends(get_current_user_id),
                    use_case: CommunityService = Depends(service)):
    try:
        await use_case.save_post(user_id, post_id, True)
        return {"saved": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.delete("/posts/{post_id}/save")
async def unsave_post(post_id: UUID, user_id: str = Depends(get_current_user_id),
                      use_case: CommunityService = Depends(service)):
    try:
        await use_case.save_post(user_id, post_id, False)
        return {"saved": False}
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/posts/{post_id}/report", status_code=201)
async def report(post_id: UUID, payload: ReportInput,
                 user_id: str = Depends(get_current_user_id),
                 use_case: CommunityService = Depends(service)):
    try:
        await use_case.report(user_id, post_id, payload.reason)
        return {"reported": True}
    except Exception as exc:
        raise translate(exc) from exc

