from dataclasses import dataclass
from typing import Any, Dict, List, Optional


@dataclass(frozen=True)
class CreateHandshakeDTO:
    patient_id: str
    soap_bundle: Dict[str, Any]


@dataclass(frozen=True)
class CreateHandshakeResultDTO:
    handshake_id: str
    pin: str
    qr_payload: str
    web_review_url: str
    expires_at: str


@dataclass(frozen=True)
class ClaimHandshakeDTO:
    handshake_id: str
    pin: str
    client_ip: Optional[str] = None


@dataclass(frozen=True)
class ClaimHandshakeResultDTO:
    handshake_id: str
    session_token: str
    soap_bundle: Dict[str, Any]
    expires_at: str


@dataclass(frozen=True)
class CompleteHandshakeDTO:
    handshake_id: str
    session_token: str
    prescribed_medications: Optional[List[Dict[str, Any]]] = None
    doctor_notes: Optional[str] = None


@dataclass(frozen=True)
class CompleteHandshakeResultDTO:
    handshake_id: str
    status: str
    completed_at: str
    prescribed_medications: Optional[List[Dict[str, Any]]] = None


@dataclass(frozen=True)
class HandshakeStatusResultDTO:
    handshake_id: str
    status: str
    is_expired: bool
    prescribed_medications: Optional[List[Dict[str, Any]]] = None
    doctor_notes: Optional[str] = None
