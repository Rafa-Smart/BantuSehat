import base64
from typing import Dict, Any, Optional, Tuple
import httpx
from app.core.config import get_settings
from app.infrastructure.ai.ai_keys import has_provider_keys
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.wound_record import WoundHealingPhase
from app.domain.repositories.base_wound_classifier_gateway import BaseWoundClassifierGateway
from app.domain.services.wound_taxonomy import WOUND_TAXONOMY
from app.infrastructure.vision.vision_http import (
    build_gemini_payload,
    post_gemini_json_with_model_fallback,
)
from app.infrastructure.vision.vision_image_utils import normalize_image_for_vision
from app.infrastructure.vision.wound_prompts import build_gemini_wound_prompt
from app.infrastructure.vision.wound_response_parser import (
    REQUIRED_WOUND_FIELDS,
    validate_wound_vision_parsed,
)


class GeminiWoundClassifierGateway(BaseWoundClassifierGateway):
    """
    Gateway inferensi penglihatan medis untuk analisis luka berbasis Google Gemini Multimodal Vision,
    gagal secara eksplisit bila provider tidak tersedia; tidak menghasilkan klasifikasi tiruan.
    """

    def __init__(self, api_key: str = None):
        settings = get_settings()
        self.api_key = api_key or settings.GEMINI_API_KEY
        configured_model = (settings.GEMINI_MODEL or "").strip().removeprefix("models/")
        self.candidate_models = list(
            dict.fromkeys([m for m in [configured_model, "gemini-2.5-flash", "gemini-flash-latest"] if m])
        )
        self.endpoint = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.candidate_models[0]}:generateContent"
        )

    async def classify_wound(
        self, image_bytes: bytes, patient_context: Optional[str] = None
    ) -> Tuple[str, Optional[WoundHealingPhase], Optional[int], Optional[int], bool, bool, Dict[str, Any]]:
        """Classify visible wound patterns without estimating healing progress or duration."""
        if not has_provider_keys("gemini", self.api_key):
            raise ThirdPartyServiceError("GEMINI_API_KEY belum dikonfigurasi untuk mode production.")

        try:
            normalized_bytes = normalize_image_for_vision(image_bytes)
            b64_image = base64.b64encode(normalized_bytes).decode("utf-8")
            prompt = build_gemini_wound_prompt(patient_context)
            payload = build_gemini_payload(prompt, b64_image)

            async with httpx.AsyncClient(timeout=45.0) as client:
                parsed = await post_gemini_json_with_model_fallback(
                    client, self.endpoint, self.candidate_models, self.api_key, payload
                )

                missing = REQUIRED_WOUND_FIELDS.difference(parsed)
                if missing:
                    raise ValueError(f"Respons wound vision tidak lengkap: {', '.join(sorted(missing))}")
                key, infection, tetanus = validate_wound_vision_parsed(parsed)

                return WOUND_TAXONOMY[key]["name"], None, None, None, infection, tetanus, parsed

        except Exception as e:
            raise ThirdPartyServiceError("Gemini Vision WoundScan tidak tersedia atau mengembalikan respons tidak valid.") from e
