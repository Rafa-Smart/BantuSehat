"""Public community and role-checked doctor/admin endpoints."""

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, Response
from pydantic import BaseModel, Field, field_validator

from app.application.ports.community_store import StoreRequestError
from app.application.services.community_service import CommunityError, CommunityService
from app.application.services.community_dm_service import CommunityDmService
from app.application.services.consultation_video_service import ConsultationVideoService
from app.presentation.dependencies import get_community_store, get_consultation_video_service, get_image_inspector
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
    return get_image_inspector().sanitize_community_photo(raw)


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
    duration_minutes: int = Field(default=20, ge=15, le=45)
    kind: str = Field(default="video", pattern="^(video|in_person)$")
    location: str = Field(default="", max_length=160)

    @field_validator("starts_at")
    @classmethod
    def timezone_required(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            raise ValueError("Zona waktu jadwal wajib disertakan.")
        return value


class BulkSlotInput(BaseModel):
    starts_at: list[datetime] = Field(min_length=1, max_length=60)
    duration_minutes: int = Field(ge=15, le=45)
    kind: str = Field(pattern="^(video|in_person)$")
    location: str = Field(default="", max_length=160)

    @field_validator("starts_at")
    @classmethod
    def timezone_required(cls, values: list[datetime]) -> list[datetime]:
        if any(value.tzinfo is None for value in values):
            raise ValueError("Zona waktu jadwal wajib disertakan.")
        return values


class UsernameInput(BaseModel):
    username: str = Field(min_length=3, max_length=21)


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

