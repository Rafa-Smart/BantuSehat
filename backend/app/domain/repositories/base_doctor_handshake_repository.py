from abc import ABC, abstractmethod
from typing import Any, Dict, List, Optional
from app.domain.entities.doctor_handshake import DoctorHandshakeSession


class BaseDoctorHandshakeRepository(ABC):
    @abstractmethod
    async def create_session(self, session: DoctorHandshakeSession) -> DoctorHandshakeSession:
        """Create new ephemeral doctor handshake session."""
        pass

    @abstractmethod
    async def get_session_by_id(self, session_id: str) -> Optional[DoctorHandshakeSession]:
        """Fetch handshake session by ID."""
        pass

    @abstractmethod
    async def record_failed_attempt(
        self, session_id: str, new_count: int, auto_burn: bool = False
    ) -> Optional[DoctorHandshakeSession]:
        """Record a failed PIN attempt, optionally auto-burning if threshold exceeded."""
        pass

    @abstractmethod
    async def claim_session(self, session_id: str) -> Optional[DoctorHandshakeSession]:
        """Mark session as claimed by doctor."""
        pass

    @abstractmethod
    async def complete_session(
        self,
        session_id: str,
        prescribed_medications: Optional[List[Dict[str, Any]]] = None,
        doctor_notes: Optional[str] = None,
    ) -> Optional[DoctorHandshakeSession]:
        """Complete session with doctor notes and prescription."""
        pass

    @abstractmethod
    async def mark_expired(self, session_id: str) -> Optional[DoctorHandshakeSession]:
        """Mark session as expired."""
        pass
