from abc import ABC, abstractmethod
from typing import List, Optional
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk, ClinicalChatMessage
from app.domain.entities.clinical_chat_session_status import ClinicalChatSessionStatus

class BaseKnowledgeRepository(ABC):
    """
    Kontrak murni repository pengetahuan medis (Pure Domain Interface).
    Memisahkan abstraksi pencarian panduan KMK 1186 dan penyimpanan pesan.
    """

    @abstractmethod
    async def match_guidelines(
        self,
        query_embedding: List[float],
        match_threshold: float = 0.40,
        match_count: int = 4,
        filter_topic: Optional[str] = None
    ) -> List[MedicalKnowledgeChunk]:
        """Mencari potongan panduan medis terdekat berdasarkan vektor embedding."""
        pass

    @abstractmethod
    async def save_chat_message(
        self,
        consultation_id: str,
        sender: str,
        message_text: str,
        citation_metadata: List[dict],
        interaction_metadata: Optional[dict] = None,
    ) -> str:
        """Menyimpan pesan percakapan ke dalam riwayat konsultasi."""
        pass

    @abstractmethod
    async def get_consultation_messages(
        self,
        consultation_id: str
    ) -> List[ClinicalChatMessage]:
        """Mengambil riwayat percakapan untuk konteks multi-turn."""
        pass

    @abstractmethod
    async def get_latest_consultation_id(self, user_id: str) -> Optional[str]:
        """Mengambil sesi konsultasi terbaru yang memiliki pesan milik user."""
        pass

    @abstractmethod
    async def get_consultation_status(
        self, consultation_id: str, user_id: str
    ) -> Optional[ClinicalChatSessionStatus]:
        """Mengambil status triase sesi setelah memverifikasi pemiliknya."""
        pass

    async def list_user_consultations(self, user_id: str) -> List[dict]:
        """Daftar ringkasan konsultasi milik pasien tanpa isi pesan klinis."""
        raise NotImplementedError
