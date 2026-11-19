import asyncio
import base64
import json
import math
from typing import Dict, Any, Tuple
import httpx
from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.skin_record import LesionRiskLevel
from app.domain.repositories.base_skin_classifier_gateway import BaseSkinClassifierGateway
from app.domain.services.dermascan_taxonomy import HAM10000_TAXONOMY, evaluate_abcde_risk

class GeminiSkinClassifierGateway(BaseSkinClassifierGateway):
    """
    Gateway inferensi penglihatan medis berbasis Google Gemini Multimodal Vision,
    gagal secara eksplisit bila provider tidak tersedia; tidak menghasilkan klasifikasi tiruan.
    """

    def __init__(self, api_key: str = None):
        settings = get_settings()
        self.api_key = api_key or settings.GEMINI_API_KEY
        self.endpoint = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{settings.GEMINI_MODEL}:generateContent"
        )

    async def classify_and_locate(
        self, image_bytes: bytes
    ) -> Tuple[str, float, LesionRiskLevel, Tuple[int, int, int, int], Dict[str, Any]]:
        """Menganalisis gambar lesi kulit dan mengembalikan perkiraan kotak fokus model."""
        if not self.api_key:
            raise ThirdPartyServiceError("GEMINI_API_KEY belum dikonfigurasi untuk mode production.")

        try:
            b64_image = base64.b64encode(image_bytes).decode("utf-8")
            prompt = (
                "Anda adalah asisten skrining visual, bukan dokter dan tidak menetapkan diagnosis. "
                "Analisis foto lesi kulit sebagai perkiraan berbantuan AI berdasarkan 7 label HAM10000/ISIC: "
                "'mel' (Melanoma), 'bcc' (Basal Cell Carcinoma), "
                "'akiec' (Actinic Keratosis), 'bkl' (Benign Keratosis), 'nv' (Melanocytic Nevi), "
                "'df' (Dermatofibroma), 'vasc' (Vascular Lesion).\n"
                "Laporkan hanya temuan visual kualitatif. Jangan mengukur milimeter tanpa skala, "
                "jangan menyimpulkan perubahan dari satu foto, dan jangan memberi skor desimal yang tampak terkalibrasi. "
                "Kembalikan HANYA JSON murni dengan format:\n"
                "{\n"
                '  "predicted_class_code": "mel" | "bcc" | "akiec" | "bkl" | "nv" | "df" | "vasc",\n'
                '  "confidence": 0.8500,\n'
                '  "focal_box": [ymin, xmin, ymax, xmax],\n'
                '  "asymmetry_detected": true,\n'
                '  "border_irregular": true,\n'
                '  "detected_colors": ["black", "dark brown"],\n'
                '  "clinical_notes": "Tepi berlekuk tidak beraturan dengan area pigmentasi gelap di kuadran sentral."\n'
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
                    "predicted_class_code", "confidence", "focal_box", "asymmetry_detected",
                    "border_irregular", "detected_colors", "clinical_notes",
                }
                missing = required_fields.difference(parsed)
                if missing:
                    raise ValueError(f"Respons vision tidak lengkap: {', '.join(sorted(missing))}")

                code = str(parsed["predicted_class_code"]).lower()
                if code not in HAM10000_TAXONOMY:
                    raise ValueError("Kode kelas lesi tidak dikenal.")

                tax_info = HAM10000_TAXONOMY[code]
                raw_confidence = parsed["confidence"]
                if isinstance(raw_confidence, bool) or not isinstance(raw_confidence, (int, float)):
                    raise ValueError("Confidence vision bukan angka.")
                confidence = float(raw_confidence)
                if not math.isfinite(confidence) or not 0.0 <= confidence <= 1.0:
                    raise ValueError("Confidence vision berada di luar rentang 0..1.")
                focal_box_raw = parsed["focal_box"]
                if (not isinstance(focal_box_raw, list) or len(focal_box_raw) != 4
                        or any(type(v) is not int for v in focal_box_raw)):
                    raise ValueError("Kotak fokus vision tidak valid.")
                ymin, xmin, ymax, xmax = focal_box_raw
                # Jika koordinat dalam skala 0..1000 khas Gemini Vision, konversi ke 0..224
                if (ymax > 224 or xmax > 224) and 0 <= ymin < ymax <= 1000 and 0 <= xmin < xmax <= 1000:
                    ymin = int(ymin * 224 / 1000)
                    xmin = int(xmin * 224 / 1000)
                    ymax = max(ymin + 1, min(224, int(ymax * 224 / 1000)))
                    xmax = max(xmin + 1, min(224, int(xmax * 224 / 1000)))
                if not (0 <= ymin < ymax <= 224 and 0 <= xmin < xmax <= 224):
                    raise ValueError("Koordinat kotak fokus vision berada di luar gambar.")
                focal_box = (ymin, xmin, ymax, xmax)

                # Evaluasi ABCDE
                raw_asymmetry = parsed["asymmetry_detected"]
                raw_border = parsed["border_irregular"]
                colors = parsed["detected_colors"]
                clinical_notes = parsed["clinical_notes"]
                if type(raw_asymmetry) is not bool or type(raw_border) is not bool:
                    raise ValueError("Temuan visual asimetri atau tepi tidak valid.")
                if (not isinstance(colors, list) or len(colors) > 8
                        or any(not isinstance(color, str) or not color.strip() for color in colors)):
                    raise ValueError("Daftar warna lesi tidak valid.")
                if not isinstance(clinical_notes, str) or len(clinical_notes) > 2000:
                    raise ValueError("Catatan klinis vision tidak valid.")
                risk_level, abcde_assessment = evaluate_abcde_risk(
                    asymmetry_detected=raw_asymmetry,
                    border_irregular=raw_border,
                    color_count=len(colors),
                    detected_colors=colors,
                    diameter_mm=None,
                    evolving_signs=None,
                    clinical_notes=clinical_notes
                )

                # Jika patologi ganas, pastikan risk_level minimum sesuai taksonomi
                if tax_info["risk_level"] == LesionRiskLevel.HIGH:
                    risk_level = LesionRiskLevel.HIGH
                elif tax_info["risk_level"] == LesionRiskLevel.MODERATE:
                    risk_level = LesionRiskLevel.MODERATE

                return tax_info["indonesian_name"], confidence, risk_level, focal_box, parsed

        except Exception as e:
            raise ThirdPartyServiceError("Gemini Vision DermaScan tidak tersedia atau mengembalikan respons tidak valid.") from e
