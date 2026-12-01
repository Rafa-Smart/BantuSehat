import re
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, field_validator


class CreateHandshakeRequest(BaseModel):
    soap_bundle: Dict[str, Any] = Field(..., description="SOAP and clinical data bundle")


class CreateHandshakeResponse(BaseModel):
    handshake_id: str
    pin: str
    qr_payload: str
    web_review_url: str
    expires_at: str


class ClaimHandshakeRequest(BaseModel):
    handshake_id: str
    pin: str = Field(..., min_length=4, max_length=4, pattern=r"^\d{4}$", description="4-digit numeric PIN")


class ClaimHandshakeResponse(BaseModel):
    handshake_id: str
    session_token: str
    soap_bundle: Dict[str, Any]
    expires_at: str


class PrescriptionItemSchema(BaseModel):
    medicine_name: str = Field(..., min_length=1, max_length=160)
    dosage: str = Field(..., min_length=1, max_length=100)
    frequency: str = Field(..., min_length=1, max_length=160)
    scheduled_times: Optional[List[str]] = Field(default_factory=list, max_length=24)
    duration_days: Optional[int] = Field(default=3, ge=1, le=365)
    notes: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("scheduled_times")
    @classmethod
    def validate_scheduled_times(cls, value: Optional[List[str]]) -> Optional[List[str]]:
        if value is None:
            return value
        for time_value in value:
            if not isinstance(time_value, str) or not re.fullmatch(
                r"(?:[01]\d|2[0-3]):[0-5]\d", time_value
            ):
                raise ValueError("Waktu pengingat harus memakai format HH:MM.")
        return value


class CompleteHandshakeRequest(BaseModel):
    handshake_id: str
    session_token: str
    prescribed_medications: Optional[List[PrescriptionItemSchema]] = Field(default_factory=list, max_length=20)
    doctor_notes: Optional[str] = Field(default=None, max_length=4000)


class CompleteHandshakeResponse(BaseModel):
    handshake_id: str
    status: str
    completed_at: str
    prescribed_medications: Optional[List[PrescriptionItemSchema]] = None


class HandshakeStatusResponse(BaseModel):
    handshake_id: str
    status: str
    is_expired: bool
    prescribed_medications: Optional[List[PrescriptionItemSchema]] = None
    doctor_notes: Optional[str] = None
