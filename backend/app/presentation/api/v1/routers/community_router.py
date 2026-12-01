"""Public community and role-checked doctor/admin endpoints."""

from datetime import datetime
from io import BytesIO
from uuid import UUID

import httpx
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, Response
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field, field_validator

from app.application.services.community_service import CommunityError, CommunityService
from app.application.services.community_dm_service import CommunityDmService
from app.application.services.consultation_video_service import ConsultationVideoService
from app.presentation.dependencies import get_consultation_video_service, get_supabase_client
from app.presentation.patient_security import get_current_user_id, get_optional_user_id

router = APIRouter(prefix="/community", tags=["Community and Consultations"])


def service() -> CommunityService:
    return CommunityService(get_supabase_client())


def dm_service() -> CommunityDmService:
    return CommunityDmService(get_supabase_client())


def translate(exc: Exception) -> HTTPException:
    if isinstance(exc, CommunityError):
        return HTTPException(exc.status_code, str(exc))
    if isinstance(exc, httpx.HTTPStatusError):
        if exc.response.status_code == 409:
            return HTTPException(409, "Data sudah berubah. Muat ulang lalu coba lagi.")
        return HTTPException(503, "Penyimpanan komunitas belum siap. Periksa migrasi Supabase.")
    return HTTPException(503, "Layanan komunitas sementara tidak tersedia.")


async def clean_image(upload: UploadFile) -> bytes:
    raw = await upload.read(5 * 1024 * 1024 + 1)
    if len(raw) > 5 * 1024 * 1024 or not raw:
        raise CommunityError("Foto harus berukuran paling besar 5 MB.", 413)
    try:
        image = Image.open(BytesIO(raw))
        image.verify()
        image = Image.open(BytesIO(raw))
        if image.format not in ("JPEG", "PNG", "WEBP"):
            raise CommunityError("Gunakan foto JPEG, PNG, atau WebP.", 415)
        if image.width * image.height > 20_000_000:
            raise CommunityError("Resolusi foto terlalu besar.", 413)
        image.thumbnail((1600, 1600))
        clean = Image.new("RGB", image.size, "white")
        if image.mode in ("RGBA", "LA"):
            clean.paste(image, mask=image.getchannel("A"))
        else:
            clean.paste(image.convert("RGB"))
        output = BytesIO()
        clean.save(output, format="JPEG", quality=85, optimize=True)
        return output.getvalue()
    except (UnidentifiedImageError, OSError) as exc:
        raise CommunityError("Foto tidak dapat dibaca.", 415) from exc


class ProfileInput(BaseModel):
    display_name: str = Field(min_length=2, max_length=80)
    bio: str = Field(default="", max_length=500)


class PostInput(BaseModel):
    caption: str = Field(min_length=1, max_length=3000)
    anonymous: bool = False


class CommentInput(BaseModel):
    body: str = Field(min_length=1, max_length=1000)
    parent_id: UUID | None = None


class CommentEditInput(BaseModel):
    body: str = Field(min_length=1, max_length=1000)


class ReportInput(BaseModel):
    reason: str = Field(min_length=5, max_length=500)


class DoctorInput(BaseModel):
    specialty: str = Field(min_length=2, max_length=100)
    license_reference: str = Field(min_length=5, max_length=160)


class ReviewInput(BaseModel):
    approved: bool
    note: str = Field(default="", max_length=500)


class ReportReviewInput(BaseModel):
    hide: bool


class DoctorStatusInput(BaseModel):
    suspended: bool
    note: str = Field(default="", max_length=500)


class AppointmentNoteInput(BaseModel):
    doctor_note: str = Field(default="", max_length=5000)


class SlotInput(BaseModel):
    starts_at: datetime

    @field_validator("starts_at")
    @classmethod
    def timezone_required(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            raise ValueError("Zona waktu jadwal wajib disertakan.")
        return value


class BookingInput(BaseModel):
    slot_id: UUID
    note: str = Field(default="", max_length=500)


class DmMessageInput(BaseModel):
    body: str = Field(min_length=1, max_length=2000)
    client_nonce: UUID

    @field_validator("body")
    @classmethod
    def nonblank_body(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Pesan tidak boleh kosong.")
        return cleaned


class DmStartInput(DmMessageInput):
    member_id: UUID


class DmDecisionInput(BaseModel):
    accept: bool


class AppointmentAction(BaseModel):
    action: str


@router.get("/posts")
async def posts(limit: int = Query(20, ge=1, le=30), before: datetime | None = None,
                sort: str = Query("new", pattern="^(new|hot|top)$"),
                offset: int = Query(0, ge=0, le=100),
                user_id: str | None = Depends(get_optional_user_id),
                use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_posts(
            limit, before.isoformat() if before else None, user_id, sort=sort, offset=offset,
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


class MediaUploadInput(BaseModel):
    content_type: str = Field(max_length=60)
    size_bytes: int = Field(gt=0)


class MediaConfirmInput(BaseModel):
    path: str = Field(max_length=300)
    content_type: str = Field(max_length=60)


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


@router.get("/me")
async def me(user_id: str = Depends(get_current_user_id),
             use_case: CommunityService = Depends(service)):
    try:
        return use_case.public_member(await use_case.member(user_id), include_private=True)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/members/{member_id}")
async def member_profile(member_id: UUID,
                         user_id: str | None = Depends(get_optional_user_id),
                         use_case: CommunityService = Depends(service)):
    try:
        return await use_case.public_profile(member_id, user_id)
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


@router.post("/doctor/apply")
async def apply_doctor(payload: DoctorInput, user_id: str = Depends(get_current_user_id),
                       use_case: CommunityService = Depends(service)):
    try:
        return await use_case.apply_doctor(user_id, payload.specialty, payload.license_reference)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/doctor/proof")
async def upload_doctor_proof(photo: UploadFile = File(...),
                              user_id: str = Depends(get_current_user_id),
                              use_case: CommunityService = Depends(service)):
    try:
        image_bytes = await clean_image(photo)
        await use_case.upload_doctor_proof(user_id, image_bytes)
        return {"uploaded": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/applications/{doctor_id}/proof")
async def view_doctor_proof(doctor_id: UUID, user_id: str = Depends(get_current_user_id),
                            use_case: CommunityService = Depends(service)):
    try:
        image_bytes = await use_case.doctor_proof(user_id, doctor_id)
        return Response(image_bytes, media_type="image/jpeg", headers={"Cache-Control": "no-store"})
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/applications")
async def applications(user_id: str = Depends(get_current_user_id),
                       use_case: CommunityService = Depends(service)):
    try:
        return await use_case.doctor_applications(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/admin/applications/{doctor_id}/review")
async def review_doctor(doctor_id: UUID, payload: ReviewInput,
                        user_id: str = Depends(get_current_user_id),
                        use_case: CommunityService = Depends(service)):
    try:
        return await use_case.review_doctor(user_id, doctor_id, payload.approved, payload.note)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/reports")
async def reports(user_id: str = Depends(get_current_user_id),
                  use_case: CommunityService = Depends(service)):
    try:
        return await use_case.reports(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/usage")
async def usage(user_id: str = Depends(get_current_user_id),
                use_case: CommunityService = Depends(service)):
    try:
        return await use_case.usage(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/admin/reports/{report_id}/review")
async def review_report(report_id: UUID, payload: ReportReviewInput,
                        user_id: str = Depends(get_current_user_id),
                        use_case: CommunityService = Depends(service)):
    try:
        await use_case.review_report(user_id, report_id, payload.hide)
        return {"reviewed": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/doctors")
async def admin_doctors(user_id: str = Depends(get_current_user_id),
                        use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_admin_doctors(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/admin/doctors/{doctor_id}/status")
async def set_doctor_status(doctor_id: UUID, payload: DoctorStatusInput,
                            user_id: str = Depends(get_current_user_id),
                            use_case: CommunityService = Depends(service)):
    try:
        return await use_case.set_doctor_status(user_id, doctor_id, payload.suspended, payload.note)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/comment-reports")
async def comment_reports(user_id: str = Depends(get_current_user_id),
                          use_case: CommunityService = Depends(service)):
    try:
        return await use_case.comment_reports(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/admin/comment-reports/{report_id}/review")
async def review_comment_report(report_id: UUID, payload: ReportReviewInput,
                                user_id: str = Depends(get_current_user_id),
                                use_case: CommunityService = Depends(service)):
    try:
        await use_case.review_comment_report(user_id, report_id, payload.hide)
        return {"reviewed": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/admin/audit")
async def admin_audit(limit: int = Query(25, ge=1, le=100),
                      user_id: str = Depends(get_current_user_id),
                      use_case: CommunityService = Depends(service)):
    try:
        return await use_case.list_audit_logs(user_id, limit)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/doctors/{doctor_id}/slots")
async def slots(doctor_id: UUID, use_case: CommunityService = Depends(service)):
    try:
        return await use_case.slots(doctor_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/doctor/slots", status_code=201)
async def create_slot(payload: SlotInput, user_id: str = Depends(get_current_user_id),
                      use_case: CommunityService = Depends(service)):
    try:
        return await use_case.create_slot(user_id, payload.starts_at)
    except Exception as exc:
        raise translate(exc) from exc


@router.delete("/doctor/slots/{slot_id}")
async def close_slot(slot_id: UUID, user_id: str = Depends(get_current_user_id),
                     use_case: CommunityService = Depends(service)):
    try:
        await use_case.close_slot(user_id, slot_id)
        return {"closed": True}
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/appointments", status_code=201)
async def book(payload: BookingInput, user_id: str = Depends(get_current_user_id),
               use_case: CommunityService = Depends(service)):
    try:
        return await use_case.book(user_id, payload.slot_id, payload.note)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/appointments")
async def appointments(user_id: str = Depends(get_current_user_id),
                       use_case: CommunityService = Depends(service)):
    try:
        return await use_case.appointments(user_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.get("/appointments/{appointment_id}")
async def appointment_detail(appointment_id: UUID,
                             user_id: str = Depends(get_current_user_id),
                             use_case: CommunityService = Depends(service)):
    try:
        return await use_case.appointment_detail(user_id, appointment_id)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/appointments/{appointment_id}/action")
async def appointment_action(appointment_id: UUID, payload: AppointmentAction,
                             user_id: str = Depends(get_current_user_id),
                             use_case: CommunityService = Depends(service)):
    try:
        return await use_case.change_appointment(user_id, appointment_id, payload.action)
    except Exception as exc:
        raise translate(exc) from exc


@router.patch("/appointments/{appointment_id}/note")
async def save_appointment_note(appointment_id: UUID, payload: AppointmentNoteInput,
                                user_id: str = Depends(get_current_user_id),
                                use_case: CommunityService = Depends(service)):
    try:
        return await use_case.save_appointment_note(user_id, appointment_id, payload.doctor_note)
    except Exception as exc:
        raise translate(exc) from exc


@router.post("/appointments/{appointment_id}/join")
async def join_appointment(appointment_id: UUID, user_id: str = Depends(get_current_user_id),
                           video: ConsultationVideoService = Depends(get_consultation_video_service)):
    try:
        return await video.join_credentials(user_id, appointment_id)
    except Exception as exc:
        raise translate(exc) from exc
