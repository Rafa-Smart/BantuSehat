from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional


class HandshakeStatus(str, Enum):
    PENDING = "pending"
    CLAIMED = "claimed"
    COMPLETED = "completed"
    EXPIRED = "expired"


@dataclass(frozen=True)
class DoctorHandshakeSession:
    id: str
    patient_id: str
    pin_hash: str
    pin_salt: str
    encrypted_soap_payload: Dict[str, Any]
    failed_attempts: int = 0
    prescribed_medications: Optional[List[Dict[str, Any]]] = None
    doctor_notes: Optional[str] = None
    status: HandshakeStatus = HandshakeStatus.PENDING
    created_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    expires_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )

    def is_expired(self, now: Optional[datetime] = None) -> bool:
        if self.status == HandshakeStatus.EXPIRED:
            return True
        current_time = now or datetime.now(timezone.utc)
        try:
            exp = datetime.fromisoformat(self.expires_at.replace("Z", "+00:00"))
            return current_time >= exp
        except Exception:
            return True

    def can_attempt(self, now: Optional[datetime] = None) -> bool:
        if self.status != HandshakeStatus.PENDING:
            return False
        if self.failed_attempts >= 5:
            return False
        return not self.is_expired(now)
