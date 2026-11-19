import asyncio
import base64
import json
from typing import Dict, Any, Optional, Tuple
import httpx
from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.wound_record import WoundHealingPhase
from app.domain.repositories.base_wound_classifier_gateway import BaseWoundClassifierGateway
from app.domain.services.wound_taxonomy import WOUND_TAXONOMY

class GeminiWoundClassifierGateway(BaseWoundClassifierGateway):
    """
    Gateway inferensi penglihatan medis untuk analisis luka berbasis Google Gemini Multimodal Vision,
    gagal secara eksplisit bila provider tidak tersedia; tidak menghasilkan klasifikasi tiruan.
    """

    def __init__(self, api_key: str = None):
        settings = get_settings()
        self.api_key = api_key or settings.GEMINI_API_KEY
        self.endpoint = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.GEMINI_MODEL}:generateContent"
        )

    async def classify_wound(
        self, image_bytes: bytes
    ) -> Tuple[str, Optional[WoundHealingPhase], Optional[int], Optional[int], bool, bool, Dict[str, Any]]:
        """Classify visible wound patterns without estimating healing progress or duration."""
        if not self.api_key:
            raise ThirdPartyServiceError("GEMINI_API_KEY belum dikonfigurasi untuk mode production.")

        try:
            b64_image = base64.b64encode(image_bytes).decode("utf-8")
            prompt = (
                "Anda adalah asisten klasifikasi visual berbantuan AI, bukan dokter dan tidak menetapkan diagnosis. "
                "Perkirakan pola visual luka dari foto saja; jangan menyimpulkan kebutuhan obat atau imunisasi. "
                "Tanda infeksi yang tampak bukan konfirmasi diagnosis. Status tetanus tidak dapat ditentukan "
                "dari foto dan memerlukan penilaian tenaga kesehatan berdasarkan luka serta riwayat imunisasi.\n"
                "- wound_type_key: 'burn_degree_1' (Luka bakar superficial eritema), "
                "'burn_degree_2' (Luka bakar lepuh/bula partial thickness), "
                "'burn_degree_3' (Luka bakar arang/eschar full thickness), "
                "'cut_superficial' (Luka sayat dangkal bersih), "
                "'cut_deep' (pola luka sayat tampak dalam atau menganga), "
                "'puncture_wound' (Luka tusuk benda tajam/berkarat), "
                "'infected_wound' (Luka dengan nanah/pus atau selulitis), "
                "'diabetic_ulcer' (key kompatibilitas untuk pola ulkus kaki kronis; jangan menyimpulkan diabetes/penyebab dari foto).\n"
                "- infection_signs: hanya perkiraan tanda visual, bukan diagnosis infeksi.\n"
                "- tetanus_risk: true hanya sebagai penanda agar tenaga kesehatan menilai luka; jangan "
                "menentukan vaksin/imunoglobulin, jadwal, atau status imunisasi dari foto. Foto tidak dapat "
                "memastikan kontaminasi tanah atau karat.\n"
                "Kembalikan HANYA JSON murni dengan format:\n"
                "{\n"
                '  "wound_type_key": "burn_degree_2",\n'
                '  "infection_signs": false,\n'
                '  "tetanus_risk": false,\n'
                '  "clinical_description": "Tampak bula berair dengan dasar eritematosa lembap khas luka bakar derajat 2."\n'
                "}"
            )

            payload = {
                "contents": [
                    {
                        "parts": [
                            {"text": prompt},
                            {
                                "inline_data": {
                                    "mime_type": "image/jpeg",
                                    "data": b64_image
                                }
                            }
                        ]
                    }
                ],
                "generationConfig": {
                    "temperature": 0.1,
                    "response_mime_type": "application/json"
                }
            }

            async with httpx.AsyncClient(timeout=45.0) as client:
                res = await client.post(
                    self.endpoint,
                    headers={"x-goog-api-key": self.api_key},
                    json=payload,
                )
                if getattr(res, "status_code", 200) == 429:
                    await asyncio.sleep(2.5)
                    res = await client.post(
                        self.endpoint,
                        headers={"x-goog-api-key": self.api_key},
                        json=payload,
                    )
                res.raise_for_status()
                data = res.json()
                raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
                parsed = json.loads(raw_text)

                required_fields = {
                    "wound_type_key", "infection_signs", "tetanus_risk", "clinical_description",
                }
                missing = required_fields.difference(parsed)
                if missing:
                    raise ValueError(f"Respons wound vision tidak lengkap: {', '.join(sorted(missing))}")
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

        except Exception as e:
            raise ThirdPartyServiceError("Gemini Vision WoundScan tidak tersedia atau mengembalikan respons tidak valid.") from e
