"""Adaptor Gemini untuk port kandidat obat. Galat jaringan atau format -> daftar kosong (tutup-gagal)."""

import asyncio
import logging
import urllib.error
from typing import List

from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.domain.entities.medicine_recommendation import MedicineCandidate
from app.domain.repositories.base_medicine_candidate_extractor import BaseMedicineCandidateExtractor
from app.infrastructure.ai import gemini_http
from app.infrastructure.ai.ai_keys import get_ai_key_pool, has_provider_keys
from app.infrastructure.ai.ai_rotation import run_sync
from app.infrastructure.ai.gemini_response_parser import first_text_part
from app.infrastructure.ai.medicine_candidate_parser import parse_candidate_json
from app.infrastructure.ai.medicine_candidate_prompt import CANDIDATE_SYSTEM_PROMPT, build_candidate_request

logger = logging.getLogger(__name__)
_RETRY_STATUSES = (404, 429, 503)


class GeminiMedicineCandidateExtractor(BaseMedicineCandidateExtractor):
    def __init__(self, api_key: str, models: List[str]) -> None:
        self._api_key = api_key
        self._models = models

    def _direct_keys(self) -> tuple:
        """Tabel kosong = kunci konfigurasi apa adanya; ada kunci di tabel = pool yang memutar."""
        if self._api_key and not get_ai_key_pool().has_stored_keys("gemini"):
            return (self._api_key,)
        return ()

    async def extract(self, question: str, evidence: List[MedicalKnowledgeChunk]) -> List[MedicineCandidate]:
        if not has_provider_keys("gemini", self._api_key) or not evidence:
            return []
        return await asyncio.to_thread(self._extract_sync, question, evidence)

    def _extract_sync(self, question: str, evidence: List[MedicalKnowledgeChunk]) -> List[MedicineCandidate]:
        payload = gemini_http.build_generate_payload(
            CANDIDATE_SYSTEM_PROMPT,
            build_candidate_request(question, evidence),
            temperature=0.1,
            maxOutputTokens=1024,
            responseMimeType="application/json",
        )
        data = gemini_http.encode_payload(payload)
        for model in self._models:
            try:
                response = run_sync(
                    get_ai_key_pool(), "gemini",
                    lambda key: gemini_http.post_generate_content(model, key, data, timeout=20),
                    self._direct_keys(),
                )
            except urllib.error.HTTPError as exc:
                if exc.code in _RETRY_STATUSES:
                    continue
                logger.warning("Kandidat obat: Gemini menolak permintaan (HTTP %s).", exc.code)
                return []
            except Exception as exc:  # jaringan/timeout: tutup-gagal, tanpa membocorkan detail
                logger.warning("Kandidat obat: panggilan Gemini gagal (%s).", type(exc).__name__)
                return []
            part = first_text_part(response)
            return parse_candidate_json(part["text"]) if part else []
        return []
