from abc import ABC, abstractmethod
from typing import List, Optional

from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk


class BaseClinicalAIService(ABC):
    """Port for clinical AI operations used by application use cases."""

    @abstractmethod
    def generate_embedding(self, text: str) -> List[float]: ...

    @abstractmethod
    def generate_clinical_response(
        self, user_message: str, context_chunks: List[MedicalKnowledgeChunk],
        history: Optional[List[dict]] = None,
        screening_context: Optional[dict] = None,
        clinical_context: Optional[dict] = None,
    ) -> str: ...

    @abstractmethod
    def generate_lab_interpretation(
        self, abnormal_items: list,
        context_chunks: Optional[List[MedicalKnowledgeChunk]] = None
    ) -> str: ...

    def generate_scan_summary(self, kind: str, facts: dict) -> dict:
        """Ringkasan hasil scan (skin/wound/lab) dalam bahasa awam sebagai JSON terstruktur."""
        raise NotImplementedError

    def generate_soap_narrative(self, evidence_payload: dict) -> dict:
        """Generate structured doctor-facing SOAP narrative JSON from de-identified evidence."""
        raise NotImplementedError
