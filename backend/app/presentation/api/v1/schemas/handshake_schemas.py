from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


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
    pin: str = Field(..., min_length=4, max_length=4, description="4-digit numeric PIN")


class ClaimHandshakeResponse(BaseModel):
    handshake_id: str
    session_token: str
    soap_bundle: Dict[str, Any]
    expires_at: str


class PrescriptionItemSchema(BaseModel):
    medicine_name: str
    dosage: str
    frequency: str
    scheduled_times: Optional[List[str]] = Field(default_factory=list)
    duration_days: Optional[int] = 3
    notes: Optional[str] = None


class CompleteHandshakeRequest(BaseModel):
    handshake_id: str
    session_token: str
    prescribed_medications: Optional[List[PrescriptionItemSchema]] = Field(default_factory=list)
    doctor_notes: Optional[str] = None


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
