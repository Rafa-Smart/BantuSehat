"""Rekomendasi obat untuk satu pertanyaan: hanya dari bukti korpus yang disetujui dan katalog BPOM live.

Alur tertutup: gerbang darurat -> ambil bukti di server -> model mengusulkan zat aktif dengan kutipan
-> kode memverifikasi kutipan terhadap bukti -> zat dicocokkan ke produk BPOM berlaku. Tanpa dosis.
Tidak ada penulisan ke database.
"""

import asyncio
import logging
from datetime import date
from typing import List

from app.application.dtos.recommendation_dtos import (
    RecommendedMedicineDTO,
    RecommendedProductDTO,
    RecommendMedicinesOutput,
)
from app.application.use_cases.catalog_matching import (
    CatalogUnavailableError,
    matching_products,
    search_catalog,
)
from app.application.use_cases.evaluate_triage import has_emergency_red_flag
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService
from app.domain.repositories.base_medicine_candidate_extractor import BaseMedicineCandidateExtractor
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.services.crisis_detector import detect_self_harm_crisis
from app.domain.services.medicine_recommendation_rules import MAX_RECOMMENDATIONS, select_grounded
from app.domain.services.reminder_draft_rules import catalog_ref_from_source_url, catalog_search_term

logger = logging.getLogger(__name__)

EVIDENCE_MATCH_THRESHOLD = 0.65
EVIDENCE_MATCH_COUNT = 5
PRODUCTS_PER_MEDICINE = 3


class RecommendMedicinesUseCase:
    def __init__(
        self,
        knowledge_repo: BaseKnowledgeRepository,
        ai_service: BaseClinicalAIService,
        extractor: BaseMedicineCandidateExtractor,
        medicine_search: SearchMedicinesUseCase,
    ) -> None:
        self._knowledge_repo = knowledge_repo
        self._ai_service = ai_service
        self._extractor = extractor
        self._medicine_search = medicine_search

    async def execute(self, question: str) -> RecommendMedicinesOutput:
        clean = question.strip()
        if not clean:
            return RecommendMedicinesOutput(status="no_evidence")
        if has_emergency_red_flag(clean.lower()) or detect_self_harm_crisis(clean).detected:
            return RecommendMedicinesOutput(status="blocked")

        embedding = await asyncio.to_thread(self._ai_service.generate_embedding, clean)
        evidence = await self._knowledge_repo.match_guidelines(
            query_embedding=embedding,
            match_threshold=EVIDENCE_MATCH_THRESHOLD,
            match_count=EVIDENCE_MATCH_COUNT,
        )
        if not evidence:
            return RecommendMedicinesOutput(status="no_evidence")

        candidates = await self._extractor.extract(clean, evidence)
        grounded = select_grounded(candidates, {chunk.id: chunk for chunk in evidence})
        chunks = {chunk.id: chunk for chunk in evidence}

        recommendations: List[RecommendedMedicineDTO] = []
        for candidate in grounded:
            term = catalog_search_term(candidate.ingredient)
            try:
                items = await search_catalog(self._medicine_search, term)
            except CatalogUnavailableError:
                logger.warning("Katalog BPOM tidak tersedia saat merekomendasikan obat")
                return RecommendMedicinesOutput(status="catalog_unavailable", recommendations=recommendations)
            products = _current_products(term, items)
            if not products:
                continue  # tutup-gagal: tanpa registrasi BPOM yang berlaku, obat tidak ditampilkan
            chunk = chunks[candidate.chunk_id]
            recommendations.append(
                RecommendedMedicineDTO(
                    ingredient=candidate.ingredient,
                    matched_name=products[0][0].generic_name,
                    requires_prescription=any(item.is_prescription_required for item, _ in products),
                    rationale=candidate.rationale,
                    evidence_quote=candidate.quote,
                    evidence_source_title=chunk.source_title,
                    evidence_source_url=chunk.source_url,
                    products=[
                        RecommendedProductDTO(
                            bpom_ref=ref,
                            name=item.generic_name,
                            source_url=item.source_url or "",
                            registration_expires_at=item.registration_expires_at,
                        )
                        for item, ref in products
                    ],
                )
            )
            if len(recommendations) == MAX_RECOMMENDATIONS:
                break
        return RecommendMedicinesOutput(status="ok", recommendations=recommendations)


def _current_products(term: str, items) -> list:
    """Produk BPOM yang registrasinya masih berlaku, beserta nomor registrasinya (EREG)."""
    today = date.today()
    result = []
    for item in matching_products(term, items, limit=PRODUCTS_PER_MEDICINE * 2):
        ref = catalog_ref_from_source_url(item.source_url)
        if not ref or not _is_registered(item.registration_expires_at, today):
            continue
        result.append((item, ref))
        if len(result) == PRODUCTS_PER_MEDICINE:
            break
    return result


def _is_registered(expires_at, today: date) -> bool:
    if not expires_at:
        return False
    try:
        return date.fromisoformat(expires_at) > today
    except ValueError:
        return False
