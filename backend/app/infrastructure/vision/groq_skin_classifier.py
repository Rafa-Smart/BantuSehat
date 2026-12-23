"""
MediCore AI — Groq Skin Classifier Gateway (Infrastructure Layer)
Implementasi inferensi penglihatan medis lesi kulit menggunakan Groq LPU Multimodal Vision (Qwen 3.8 27B).
- 1.000 request per hari gratis.
- Evaluasi taksonomi HAM10000 7-kelas dan aturan ABCDE Kemenkes.
- Fallback transparan ke Gemini bila Groq tidak tersedia.
"""

import base64
import logging
from typing import Dict, Any, Optional, Tuple
from app.core.config import get_settings
from app.domain.entities.skin_record import LesionRiskLevel
from app.domain.repositories.base_skin_classifier_gateway import BaseSkinClassifierGateway
from app.domain.services.dermascan_taxonomy import DERMASCAN_TAXONOMY
from app.infrastructure.ai.ai_keys import has_provider_keys
from app.infrastructure.ai.groq_key_pool import (
    parse_groq_api_keys,
    post_groq_json_with_round_robin,
)
from app.infrastructure.vision.gemini_skin_classifier import GeminiSkinClassifierGateway
from app.infrastructure.vision.skin_prompts import build_groq_skin_prompt
from app.infrastructure.vision.skin_response_parser import (
    derive_skin_risk_level,
    missing_skin_fields,
    validate_skin_vision_parsed,
)
from app.infrastructure.vision.vision_http import build_groq_payload, parse_groq_json_content
from app.infrastructure.vision.vision_image_utils import normalize_image_for_vision

logger = logging.getLogger(__name__)


class GroqSkinClassifierGateway(BaseSkinClassifierGateway):
    """
    Gateway inferensi penglihatan medis lesi kulit berbasis Groq Multimodal Vision.
    Menjamin kuota tinggi dan inferensi cepat dengan fallback ke Gemini.
    """

    def __init__(self, api_key: str = None):
        settings = get_settings()
        raw_keys = api_key if api_key is not None else getattr(settings, "GROQ_API_KEY", "")
        self.api_keys = parse_groq_api_keys(raw_keys)
        self.api_key = self.api_keys[0] if self.api_keys else ""
        self.model = getattr(settings, "GROQ_VISION_MODEL", "qwen/qwen3.8-27b")
        self.endpoint = "https://api.groq.com/openai/v1/chat/completions"
        self.gemini_fallback = GeminiSkinClassifierGateway()

    async def classify_and_locate(
        self, image_bytes: bytes, patient_context: Optional[str] = None
    ) -> Tuple[str, float, LesionRiskLevel, Tuple[int, int, int, int], Dict[str, Any]]:
        """Menganalisis lesi kulit melalui Groq Vision dengan fallback ke Gemini."""
        if not has_provider_keys("groq", self.api_keys):
            return await self.gemini_fallback.classify_and_locate(image_bytes, patient_context=patient_context)

        try:
            return await self._classify_with_groq(image_bytes, patient_context=patient_context)
        except Exception as exc:
            logger.warning("Groq Skin Vision gagal (%s); mencoba fallback Gemini.", type(exc).__name__)
            return await self.gemini_fallback.classify_and_locate(image_bytes, patient_context=patient_context)

    async def _classify_with_groq(
        self, image_bytes: bytes, patient_context: Optional[str] = None
    ) -> Tuple[str, float, LesionRiskLevel, Tuple[int, int, int, int], Dict[str, Any]]:
        normalized_bytes = normalize_image_for_vision(image_bytes)
        b64_image = base64.b64encode(normalized_bytes).decode("utf-8")
        prompt = build_groq_skin_prompt(patient_context)
        payload = build_groq_payload(self.model, prompt, b64_image, max_tokens=400)

        data = await post_groq_json_with_round_robin(
            self.endpoint,
            payload=payload,
            api_keys=self.api_keys,
        )
        parsed = parse_groq_json_content(data)

        missing = missing_skin_fields(parsed)
        if missing:
            raise ValueError(f"Respons Groq vision tidak lengkap: {', '.join(sorted(missing))}")

        code, confidence, focal_box = validate_skin_vision_parsed(parsed)
        risk_level = derive_skin_risk_level(code, parsed)
        return DERMASCAN_TAXONOMY[code]["indonesian_name"], confidence, risk_level, focal_box, parsed
