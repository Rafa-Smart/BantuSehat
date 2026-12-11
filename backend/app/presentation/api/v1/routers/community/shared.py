"""Public community and role-checked doctor/admin endpoints."""

from datetime import datetime
from io import BytesIO
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, Response
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field, field_validator

from app.application.ports.community_store import StoreRequestError
from app.application.services.community_service import CommunityError, CommunityService
from app.application.services.community_dm_service import CommunityDmService
from app.application.services.consultation_video_service import ConsultationVideoService
from app.presentation.dependencies import get_community_store, get_consultation_video_service
from app.presentation.patient_security import get_current_user_id, get_optional_user_id


def service() -> CommunityService:
    return CommunityService(get_community_store())


def dm_service() -> CommunityDmService:
    return CommunityDmService(get_community_store())


def translate(exc: Exception) -> HTTPException:
    if isinstance(exc, CommunityError):
        return HTTPException(exc.status_code, str(exc))
    if isinstance(exc, StoreRequestError):
        if exc.status_code == 409:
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



class MediaUploadInput(BaseModel):
    content_type: str = Field(max_length=60)
    size_bytes: int = Field(gt=0)


class MediaConfirmInput(BaseModel):
    path: str = Field(max_length=300)
    content_type: str = Field(max_length=60)

