from dataclasses import dataclass, field
from typing import List, Optional


@dataclass(frozen=True)
class RecommendedProductDTO:
    bpom_ref: str
    name: str
    source_url: str
    registration_expires_at: Optional[str]


@dataclass(frozen=True)
class RecommendedMedicineDTO:
    ingredient: str
    matched_name: str
    requires_prescription: bool
    rationale: str
    evidence_quote: str
    evidence_source_title: str
    evidence_source_url: str
    products: List[RecommendedProductDTO] = field(default_factory=list)


@dataclass(frozen=True)
class RecommendMedicinesOutput:
    status: str  # "ok" | "blocked" | "no_evidence" | "catalog_unavailable"
    recommendations: List[RecommendedMedicineDTO] = field(default_factory=list)
