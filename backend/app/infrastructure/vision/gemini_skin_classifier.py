import base64
from typing import Dict, Any, Optional, Tuple
import httpx
from app.core.config import get_settings
from app.infrastructure.ai.ai_keys import has_provider_keys
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.skin_record import LesionRiskLevel
from app.domain.repositories.base_skin_classifier_gateway import BaseSkinClassifierGateway
from app.domain.services.dermascan_taxonomy import (
    DERMASCAN_OUT_OF_SCOPE_CODES,
    DERMASCAN_TAXONOMY,
)
from app.infrastructure.vision.skin_prompts import build_gemini_skin_prompt
from app.infrastructure.vision.skin_response_parser import (
    derive_skin_risk_level,
    missing_skin_fields,
    validate_skin_vision_parsed,
)
from app.infrastructure.vision.vision_http import (
    build_gemini_payload,
    post_gemini_json_with_model_fallback,
)
from app.infrastructure.vision.vision_image_utils import (
    crop_focal_box,
    normalize_image_for_vision,
)


class GeminiSkinClassifierGateway(BaseSkinClassifierGateway):
    """
    Gateway inferensi penglihatan medis berbasis Google Gemini Multimodal Vision,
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

    async def _infer_single_pass(
        self,
        client: httpx.AsyncClient,
        image_bytes: bytes,
        is_crop_review: bool = False,
        patient_context: Optional[str] = None,
    ) -> Tuple[str, float, Tuple[int, int, int, int], Dict[str, Any]]:
        b64_image = base64.b64encode(image_bytes).decode("utf-8")
        prompt = build_gemini_skin_prompt(is_crop_review, patient_context)
        payload = build_gemini_payload(prompt, b64_image)
        parsed = await post_gemini_json_with_model_fallback(
            client, self.endpoint, self.candidate_models, self.api_key, payload
        )

        missing = missing_skin_fields(parsed)
        if missing:
            raise ValueError(f"Respons vision tidak lengkap: {', '.join(sorted(missing))}")

        code, confidence, focal_box = validate_skin_vision_parsed(parsed)
        return code, confidence, focal_box, parsed

    async def classify_and_locate(
        self, image_bytes: bytes, patient_context: Optional[str] = None
    ) -> Tuple[str, float, LesionRiskLevel, Tuple[int, int, int, int], Dict[str, Any]]:
        """Menganalisis gambar lesi kulit dengan normalisasi + verifikasi crop bila confidence rendah/borderline."""
        if not has_provider_keys("gemini", self.api_key):
            raise ThirdPartyServiceError("GEMINI_API_KEY belum dikonfigurasi untuk mode production.")

        try:
            normalized_bytes = normalize_image_for_vision(image_bytes)
            async with httpx.AsyncClient(timeout=45.0) as client:
                code, confidence, focal_box, parsed = await self._infer_single_pass(
                    client, normalized_bytes, is_crop_review=False,
                    patient_context=patient_context,
                )
                if _is_borderline(code, confidence, parsed):
                    reviewed = await self._crop_review(
                        client, normalized_bytes, focal_box, patient_context, confidence
                    )
                    if reviewed is not None:
                        code, confidence, parsed = reviewed

                risk_level = derive_skin_risk_level(code, parsed)
                return DERMASCAN_TAXONOMY[code]["indonesian_name"], confidence, risk_level, focal_box, parsed

        except Exception as e:
            raise ThirdPartyServiceError("Gemini Vision DermaScan tidak tersedia atau mengembalikan respons tidak valid.") from e

    async def _crop_review(
        self,
        client: httpx.AsyncClient,
        normalized_bytes: bytes,
        focal_box: Tuple[int, int, int, int],
        patient_context: Optional[str],
        first_pass_confidence: float,
    ) -> Optional[Tuple[str, float, Dict[str, Any]]]:
        """Second pass on the padded focal crop; returns it only when at least as confident, else None."""
        ymin, xmin, ymax, xmax = focal_box
        scaled_box = (
            int(ymin * 1000 / 224),
            int(xmin * 1000 / 224),
            int(ymax * 1000 / 224),
            int(xmax * 1000 / 224),
        )
        cropped = crop_focal_box(normalized_bytes, scaled_box, padding_ratio=0.15)
        c2, conf2, _, parsed2 = await self._infer_single_pass(
            client, cropped, is_crop_review=True,
            patient_context=patient_context,
        )
        if conf2 >= first_pass_confidence:
            return c2, conf2, parsed2
        return None


def _is_borderline(code: str, confidence: float, parsed: Dict[str, Any]) -> bool:
    return (
        code not in DERMASCAN_OUT_OF_SCOPE_CODES
        and (
            confidence < 0.78
            or (
                code in {"bkl", "nv", "akiec"}
                and (parsed["asymmetry_detected"] or parsed["border_irregular"])
            )
        )
    )
