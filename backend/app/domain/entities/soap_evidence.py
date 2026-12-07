"""Domain entities for structured, validated clinical evidence used to build SOAP records."""

from dataclasses import dataclass, field
from typing import Any, Dict, List, Literal

SourceType = Literal[
    "consultation",
    "screening",
    "measurement",
    "lab",
    "skin",
    "wound",
    "manual_note",
]

EvidenceQuality = Literal["complete", "partial"]


@dataclass(frozen=True)
class EvidenceItem:
    """Single validated clinical evidence item from a concrete user-owned record."""

    source_type: SourceType
    source_id: str
    captured_at: str
    title: str
    facts: Dict[str, Any]
    quality: EvidenceQuality
    missing: List[str] = field(default_factory=list)


@dataclass(frozen=True)
class EvidenceBundle:
    """De-identified patient profile and all validated evidence items for SOAP generation."""

    profile: Dict[str, Any]
    items: List[EvidenceItem] = field(default_factory=list)
    completeness: List[str] = field(default_factory=list)
