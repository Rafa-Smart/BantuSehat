from abc import ABC, abstractmethod
from typing import Optional
from app.domain.entities.triage import TriageFinding

class BaseTriageRepository(ABC):
    @abstractmethod
    async def save_triage_session(self, user_id: str, finding: TriageFinding) -> str:
        """Menyimpan sesi anamnesis triage ke storage persisten."""
        pass

    @abstractmethod
    async def get_latest_session(self, user_id: str) -> Optional[TriageFinding]:
        """Mengambil sesi triage terakhir pengguna."""
        pass
