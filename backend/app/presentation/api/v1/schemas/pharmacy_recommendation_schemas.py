"""Skema rekomendasi obat. Tanpa dosis: hanya zat, alasan singkat, kutipan bukti, dan produk BPOM berlaku."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field

from app.application.dtos.recommendation_dtos import RecommendedMedicineDTO, RecommendMedicinesOutput


class RecommendMedicinesRequest(BaseModel):
    question: str = Field(min_length=3, max_length=1000)


class RecommendedProductSchema(BaseModel):
    bpom_ref: str
    name: str
    source_url: str
    registration_expires_at: Optional[str] = None


class RecommendedMedicineSchema(BaseModel):
    ingredient: str
    matched_name: str
    requires_prescription: bool
    rationale: str
    evidence_quote: str
    evidence_source_title: str
    evidence_source_url: str
    products: List[RecommendedProductSchema]

    @classmethod
    def from_domain(cls, item: RecommendedMedicineDTO) -> "RecommendedMedicineSchema":
        return cls(
            ingredient=item.ingredient,
            matched_name=item.matched_name,
            requires_prescription=item.requires_prescription,
            rationale=item.rationale,
            evidence_quote=item.evidence_quote,
            evidence_source_title=item.evidence_source_title,
            evidence_source_url=item.evidence_source_url,
            products=[
                RecommendedProductSchema(
                    bpom_ref=p.bpom_ref,
                    name=p.name,
                    source_url=p.source_url,
                    registration_expires_at=p.registration_expires_at,
                )
                for p in item.products
            ],
        )


class RecommendMedicinesResponse(BaseModel):
    status: Literal["ok", "blocked", "no_evidence", "catalog_unavailable"]
    recommendations: List[RecommendedMedicineSchema] = Field(default_factory=list)

    @classmethod
    def from_output(cls, output: RecommendMedicinesOutput) -> "RecommendMedicinesResponse":
        return cls(
            status=output.status,
            recommendations=[RecommendedMedicineSchema.from_domain(r) for r in output.recommendations],
        )
