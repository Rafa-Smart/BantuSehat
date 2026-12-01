from dataclasses import dataclass, field
from typing import List, Optional
from app.domain.entities.triage import TriageUrgency

@dataclass(frozen=True)
class ClinicalCitation:
    """Entitas sitasi berbobot hukum dan medis (KMK 1186/2022)."""
    source_title: str
    source_chapter: str
    page_number: int
    source_url: str

@dataclass(frozen=True)
class MedicalKnowledgeChunk:
    """Entitas potongan data pengetahuan klinis resmi."""
    id: str
    disease_name: str
    icd_10_code: str
    topic_category: str
    content_chunk: str
    source_title: str
    source_chapter: str
    page_number: int
    source_url: str
    similarity: float = 0.0

@dataclass(frozen=True)
class ClinicalChatMessage:
    """Entitas pesan percakapan klinis multi-turn."""
    consultation_id: str
    sender: str  # 'user' | 'ai'
    message_text: str
    citation_metadata: List[dict] = field(default_factory=list)
    interaction_metadata: dict = field(default_factory=dict)
    id: Optional[str] = None
    created_at: Optional[str] = None

@dataclass(frozen=True)
class ClinicalChatResult:
    """Hasil akhir Use Case percakapan anamnesis klinis."""
    session_id: str
    reply_text: str
    urgency: TriageUrgency
    is_emergency: bool
    emergency_instruction: Optional[str]
    citations: List[ClinicalCitation]
    retrieved_chunks: List[MedicalKnowledgeChunk] = field(default_factory=list)
