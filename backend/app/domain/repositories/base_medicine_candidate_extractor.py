"""Port: mengusulkan zat aktif dari bukti klinis yang sudah diambil server (bukan dari klien)."""

from abc import ABC, abstractmethod
from typing import List

from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.domain.entities.medicine_recommendation import MedicineCandidate


class BaseMedicineCandidateExtractor(ABC):
    @abstractmethod
    async def extract(self, question: str, evidence: List[MedicalKnowledgeChunk]) -> List[MedicineCandidate]:
        """Kembalikan kandidat; kegagalan parsing harus menghasilkan daftar kosong (tutup-gagal)."""
