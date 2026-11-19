"""
MediCore AI — Groq Wound Classifier Gateway (Infrastructure Layer)
Implementasi inferensi penglihatan medis analisis luka berbasis Groq Multimodal Vision (Qwen 3.8 27B).
- 1.000 request per hari gratis.
- Klasifikasi 8 tipe pola luka resmi Kemenkes RI dan tanda infeksi.
- Fallback transparan ke Gemini bila Groq tidak tersedia.
"""

import base64
import json
import logging
import re
from typing import Dict, Any, Optional, Tuple
import httpx
from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.wound_record import WoundHealingPhase
from app.domain.repositories.base_wound_classifier_gateway import BaseWoundClassifierGateway
from app.domain.services.wound_taxonomy import WOUND_TAXONOMY
from app.infrastructure.vision.gemini_wound_classifier import GeminiWoundClassifierGateway

logger = logging.getLogger(__name__)


class GroqWoundClassifierGateway(BaseWoundClassifierGateway):
    """
    Gateway inferensi penglihatan medis analisis luka berbasis Groq Multimodal Vision.
    Menjamin kuota tinggi dan inferensi cepat dengan fallback ke Gemini.
    """

    def __init__(self, api_key: str = None):
        settings = get_settings()
        self.api_key = api_key or getattr(settings, "GROQ_API_KEY", "")
        self.model = getattr(settings, "GROQ_VISION_MODEL", "qwen/qwen3.8-27b")
        self.endpoint = "https://api.groq.com/openai/v1/chat/completions"
        self.gemini_fallback = GeminiWoundClassifierGateway()

    async def classify_wound(
        self, image_bytes: bytes
    ) -> Tuple[str, Optional[WoundHealingPhase], Optional[int], Optional[int], bool, bool, Dict[str, Any]]:
        """Menganalisis jenis luka melalui Groq Vision dengan fallback ke Gemini."""
        if not self.api_key:
            return await self.gemini_fallback.classify_wound(image_bytes)

        try:
            return await self._classify_with_groq(image_bytes)
        except Exception as exc:
            logger.warning("Groq Wound Vision gagal (%s); mencoba fallback Gemini.", type(exc).__name__)
            return await self.gemini_fallback.classify_wound(image_bytes)

    async def _classify_with_groq(
        self, image_bytes: bytes
    ) -> Tuple[str, Optional[WoundHealingPhase], Optional[int], Optional[int], bool, bool, Dict[str, Any]]:
        b64_image = base64.b64encode(image_bytes).decode("utf-8")
        prompt = (
            "Anda adalah asisten klasifikasi visual luka medis Kemenkes RI, bukan dokter. "
            "Analisis gambar luka berikut.\n"
            "Kembalikan HANYA JSON murni dengan format:\n"
            "{\n"
            '  "wound_type_key": "burn_degree_2",\n'
            '  "infection_signs": false,\n'
            '  "tetanus_risk": false,\n'
            '  "clinical_description": "Deskripsi klinis visual singkat pola luka."\n'
            "}\n"
            "wound_type_key wajib salah satu dari: burn_degree_1, burn_degree_2, burn_degree_3, "
            "cut_superficial, cut_deep, puncture_wound, infected_wound, diabetic_ulcer."
        )

        payload = {
            "model": self.model,
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64_image}"}}
                    ]
                }
            ],
            "temperature": 0.1,
            "max_tokens": 300
        }

        async with httpx.AsyncClient(timeout=35.0) as client:
            res = await client.post(
                self.endpoint,
                headers={
                    "Authorization": f"Bearer {self.api_key}",
                    "Content-Type": "application/json",
                    "User-Agent": "HEALTY-Vision/1.0",
                },
                json=payload,
            )
            res.raise_for_status()
            data = res.json()
            raw_text = data["choices"][0]["message"]["content"]
            cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text.strip(), flags=re.MULTILINE).strip()
            parsed = json.loads(cleaned)

            required_fields = {
                "wound_type_key", "infection_signs", "tetanus_risk", "clinical_description",
            }
            missing = required_fields.difference(parsed)
            if missing:
                raise ValueError(f"Respons Groq wound vision tidak lengkap: {', '.join(sorted(missing))}")

            key = parsed["wound_type_key"]
            if not isinstance(key, str) or key not in WOUND_TAXONOMY:
                raise ValueError("Kode tipe luka tidak dikenal.")

            infection = parsed["infection_signs"]
            tetanus = parsed["tetanus_risk"]
            if type(infection) is not bool or type(tetanus) is not bool:
                raise ValueError("Status infeksi/tetanus bukan nilai boolean.")

            description = parsed["clinical_description"]
            if not isinstance(description, str) or len(description) > 2000:
                raise ValueError("Deskripsi klinis vision tidak valid.")

            return WOUND_TAXONOMY[key]["name"], None, None, None, infection, tetanus, parsed
