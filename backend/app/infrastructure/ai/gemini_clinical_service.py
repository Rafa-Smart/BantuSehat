"""
MediCore AI — Gemini Clinical AI Service (Infrastructure Layer)
Implementasi Pure Python Standard Library (urllib):
- Generasi embedding 768 dimensi menggunakan gemini-embedding-001
- Chat anamnesis klinis menggunakan model Gemini Flash
- Grounded RAG dengan sitasi transparan KMK 1186/2022

Prompt ada di gemini_prompts, transport HTTP di gemini_http, dan parsing respons di
gemini_response_parser; kelas ini mengorkestrasi urutan model kandidat dan penanganan galat.
"""

import logging
import urllib.error
import urllib.request  # noqa: F401 - patch target kept stable (gemini_clinical_service.urllib.request)
from typing import List, Optional
from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService
from app.infrastructure.ai import gemini_http
from app.infrastructure.ai.ai_keys import get_ai_key_pool
from app.infrastructure.ai.ai_rotation import run_sync
from app.infrastructure.ai.gemini_prompts import (  # noqa: F401 - re-exported for existing importers
    CLINICAL_SYSTEM_PROMPT,
    build_clinical_request_text,
    build_lab_interpretation_prompt,
    describe_abnormal_items,
    format_clinical_context_block,
    format_screening_context_block,
    lab_fallback_text,
)
from app.infrastructure.ai.gemini_response_parser import (
    extract_clinical_reply,
    first_text_part,
    parse_embedding_values,
    sanitize_lab_reply,
)

logger = logging.getLogger(__name__)

EMBEDDING_DIMENSIONS = 768


class GeminiClinicalService(BaseClinicalAIService):
    _explicit_keys: tuple = ()

    def __init__(self, api_key: Optional[str] = None):
        settings = get_settings()
        self.api_key = api_key or settings.GEMINI_API_KEY
        # Kunci eksplisit dipakai apa adanya; tanpa itu kunci diambil dari pool (tabel + env).
        self._explicit_keys = (api_key,) if api_key else ()
        self.embed_model = "gemini-embedding-001"
        configured_model = (settings.GEMINI_MODEL or "").strip()
        configured_model = configured_model.removeprefix("models/")
        fallback_models = [
            "gemini-3.5-flash-lite",
            "gemini-2.5-flash",
            "gemini-flash-latest",
        ]
        self.candidate_chat_models = list(
            dict.fromkeys(
                [model for model in [configured_model, *fallback_models] if model]
            )
        )

    def _has_key(self) -> bool:
        return bool(self._explicit_keys or self.api_key or get_ai_key_pool().has_stored_keys("gemini"))

    def _direct_keys(self) -> tuple:
        """Kunci yang dipakai langsung tanpa rotasi: kunci eksplisit, atau kunci konfigurasi selama
        tabel ``ai_provider_keys`` kosong (perilaku lama persis). Ada kunci di tabel = pool yang memutar."""
        if self._explicit_keys:
            return self._explicit_keys
        if self.api_key and not get_ai_key_pool().has_stored_keys("gemini"):
            return (self.api_key,)
        return ()

    def _post_generate(self, model_name: str, data_bytes: bytes, timeout: int) -> dict:
        return run_sync(
            get_ai_key_pool(), "gemini",
            lambda key: gemini_http.post_generate_content(model_name, key, data_bytes, timeout),
            self._direct_keys(),
        )

    def generate_embedding(self, text: str) -> List[float]:
        """Menghasilkan vektor embedding 768 dimensi via gemini-embedding-001."""
        if not self._has_key():
            raise ThirdPartyServiceError("GEMINI_API_KEY belum dikonfigurasi.")
        try:
            res_json = run_sync(
                get_ai_key_pool(), "gemini",
                lambda key: gemini_http.send_request(
                    gemini_http.build_embed_request(self.embed_model, key, text, EMBEDDING_DIMENSIONS), timeout=12),
                self._direct_keys(),
            )
            return parse_embedding_values(res_json, EMBEDDING_DIMENSIONS)
        except Exception as e:
            logger.error("Gagal menghasilkan embedding Gemini (%s).", type(e).__name__)
            raise ThirdPartyServiceError("Layanan embedding Gemini sementara tidak tersedia.") from None

    def generate_clinical_response(
        self,
        user_message: str,
        context_chunks: List[MedicalKnowledgeChunk],
        history: Optional[List[dict]] = None,
        screening_context: Optional[dict] = None,
        clinical_context: Optional[dict] = None,
    ) -> str:
        """Menghasilkan jawaban anamnesis klinis dengan grounding RAG KMK 1186."""
        if not self._has_key():
            raise ThirdPartyServiceError("GEMINI_API_KEY belum dikonfigurasi.")
        request_text = build_clinical_request_text(
            user_message, context_chunks, history, screening_context, clinical_context
        )
        data_bytes = gemini_http.encode_payload(gemini_http.build_generate_payload(
            CLINICAL_SYSTEM_PROMPT, request_text, temperature=0.3, maxOutputTokens=2048,
        ))

        for model_name in self.candidate_chat_models:
            try:
                res_json = self._post_generate(model_name, data_bytes, timeout=20)
                joined = extract_clinical_reply(res_json)
                if joined:
                    return joined
            except urllib.error.HTTPError as e:
                if e.code in (404, 429, 503):
                    logger.info("Model Gemini %s gagal (HTTP %s); mencoba kandidat berikutnya.", model_name, e.code)
                    continue
                raise ThirdPartyServiceError(f"Gemini menolak permintaan (HTTP {e.code}).") from None
            except Exception:
                raise ThirdPartyServiceError("Layanan Gemini sementara tidak tersedia.") from None

        raise ThirdPartyServiceError("Semua kandidat model Gemini gagal menghasilkan respon.")

    def generate_lab_interpretation(
        self,
        abnormal_items: list,
        context_chunks: Optional[List[MedicalKnowledgeChunk]] = None
    ) -> str:
        """
        Menghasilkan ringkasan interpretasi klinis hasil lab abnormal (<200 token)
        berbahasa Indonesia yang ramah pasien, jelas, dan di-grounding dengan
        Pedoman Interpretasi Data Klinik Kemenkes RI.
        """
        if not abnormal_items:
            return "Semua parameter laboratorium darah berada dalam rentang rujukan normal."

        if not self._has_key():
            return (
                "Ditemukan parameter laboratorium di luar rentang rujukan. "
                "Silakan konsultasikan hasil ini dengan dokter; bila terdapat "
                "nilai kritis, segera menuju IGD."
            )

        items_str, has_panic = describe_abnormal_items(abnormal_items)
        prompt = build_lab_interpretation_prompt(items_str, has_panic, context_chunks)
        data_bytes = gemini_http.encode_payload(gemini_http.build_generate_payload(
            CLINICAL_SYSTEM_PROMPT, prompt, temperature=0.2, maxOutputTokens=350,
        ))

        for model_name in self.candidate_chat_models:
            try:
                res_json = self._post_generate(model_name, data_bytes, timeout=12)
                part = first_text_part(res_json)
                if part is not None:
                    return sanitize_lab_reply(part["text"])
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    logger.info("Model Gemini %s tidak tersedia untuk lab; mencoba kandidat berikutnya.", model_name)
                    continue
                raise ThirdPartyServiceError(f"Gemini menolak permintaan interpretasi lab (HTTP {e.code}).") from None
            except Exception:
                raise ThirdPartyServiceError("Layanan interpretasi Gemini sementara tidak tersedia.") from None

        return lab_fallback_text(items_str, has_panic)

    def generate_scan_summary(self, kind: str, facts: dict) -> dict:
        """Jelaskan hasil scan kepada pasien awam via Gemini (JSON ketat)."""
        if not self._has_key():
            raise ThirdPartyServiceError("Kunci API Gemini untuk ringkasan scan tidak tersedia.")

        from app.infrastructure.ai.scan_summary_prompt import build_scan_summary_prompt, parse_scan_summary_json

        system_prompt, user_prompt = build_scan_summary_prompt(kind, facts)
        data_bytes = gemini_http.encode_payload(gemini_http.build_generate_payload(
            system_prompt, user_prompt,
            temperature=0.3, maxOutputTokens=1600, responseMimeType="application/json",
        ))
        last_error: Optional[Exception] = None
        for model_name in self.candidate_chat_models:
            try:
                part = first_text_part(self._post_generate(model_name, data_bytes, timeout=18))
                if part is not None:
                    return parse_scan_summary_json(part["text"])
            except Exception as e:
                last_error = e
                logger.info("Gemini ringkasan scan pada %s gagal (%s).", model_name, type(e).__name__)
        raise ThirdPartyServiceError("Layanan AI ringkasan scan sementara tidak tersedia.") from last_error

    def generate_soap_narrative(self, evidence_payload: dict) -> dict:
        """Susun narasi SOAP deskriptif terstruktur dari evidence via Gemini."""
        if not self._has_key():
            raise ThirdPartyServiceError("Kunci API Gemini untuk narasi SOAP tidak tersedia.")

        from app.infrastructure.ai.soap_narrative_prompt import (
            build_soap_narrative_prompt,
            parse_soap_narrative_json,
        )

        system_prompt, user_prompt = build_soap_narrative_prompt(evidence_payload)
        data_bytes = gemini_http.encode_payload(gemini_http.build_generate_payload(
            system_prompt, user_prompt,
            temperature=0.2, maxOutputTokens=1800, responseMimeType="application/json",
        ))

        last_error: Optional[Exception] = None
        for model_name in self.candidate_chat_models:
            try:
                res_json = self._post_generate(model_name, data_bytes, timeout=20)
                part = first_text_part(res_json)
                if part is not None:
                    return parse_soap_narrative_json(part["text"])
            except urllib.error.HTTPError as e:
                last_error = e
                if e.code == 404:
                    logger.info("Model Gemini %s tidak tersedia untuk SOAP; mencoba kandidat berikutnya.", model_name)
                    continue
                raise ThirdPartyServiceError(f"Gemini menolak permintaan narasi SOAP (HTTP {e.code}).") from None
            except Exception as e:
                last_error = e
                logger.info("Gemini SOAP narrative pada %s gagal (%s).", model_name, type(e).__name__)
                continue

        raise ThirdPartyServiceError("Layanan AI narasi SOAP sementara tidak tersedia.") from last_error
