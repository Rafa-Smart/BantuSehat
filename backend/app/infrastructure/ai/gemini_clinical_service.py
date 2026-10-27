"""
MediCore AI — Gemini Clinical AI Service (Infrastructure Layer)
Implementasi Pure Python Standard Library (urllib):
- Generasi embedding 768 dimensi menggunakan gemini-embedding-001
- Chat anamnesis klinis menggunakan model Gemini Flash
- Grounded RAG dengan sitasi transparan KMK 1186/2022
"""

import json
import logging
import urllib.error
import urllib.request
from typing import List, Optional
from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk

logger = logging.getLogger(__name__)

CLINICAL_SYSTEM_PROMPT = """Anda adalah Dokter Spesialis Triase & Asisten Klinis Digital MediCore AI.
Tugas utama Anda adalah memberikan anamnesis klinis awal terpercaya, edukasi penyakit, dan panduan keamanan obat berbasis data resmi terintegrasi:
1. Kementerian Kesehatan Republik Indonesia (KMK No. HK.01.07/MENKES/1186/2022 & PNPK Spesialistik Kemenkes).
2. Badan Pengawas Obat dan Makanan (PIONAS BPOM RI).
3. World Health Organization (WHO Guidelines).
4. U.S. National Library of Medicine (NIH MedlinePlus).

PRINSIP WAJIB RESPON:
1. EMPATI & BAHASA: Gunakan Bahasa Indonesia yang hangat, empatik, jelas, dan mudah dipahami masyarakat umum tanpa jargon medis berbelit-belit.
2. GROUNDED CLINICAL CITATION DENGAN TAUTAN AKTIF (CLICKABLE): Setiap informasi klinis, dosis terapi resmi, efek samping, maupun tanda bahaya WAJIB menyertakan rujukan resmi berupa tautan aktif Markdown, contoh:
   - "[KMK 1186/2022: Bab IV, Hal. 91](https://jdih.kemkes.go.id/peraturan/detail/kmk-1186-2022-panduan-praktik-klinis-dokter-fktp)"
   - "[PIONAS BPOM RI: Monografi Siprofloksasin](https://pionas.pom.go.id)"
   - "[PNPK Stroke Kemenkes RI](https://yankes.kemkes.go.id)"
   - "[WHO Guidelines](https://www.who.int)"
   - "[NIH MedlinePlus](https://medlineplus.gov)"
3. KEAMANAN OBAT & INTERAKSI:
   - Selalu sebutkan peringatan kehamilan (misal: Kategori D pada trimester 3 untuk NSAID/Ibuprofen/Asam Mefenamat atau Kaptopril).
   - Selalu ingatkan interaksi obat berbahaya jika relevan (misal: Siprofloksasin jangan diminum bersamaan dengan Antasida/besi/susu, beri jeda 2 jam).
   - Tegaskan kontraindikasi keras (misal: larangan NSAID pada suspek Demam Berdarah Dengue).
4. RED FLAGS / KEDARURATAN MEDIS: Bila terdeteksi tanda bahaya (nyeri dada menjalar, sesak napas berat, lumpuh separuh badan/bicara pelo, kejang, muntah darah), langsung arahkan pasien dengan tegas ke IGD Rumah Sakit atau hubungi Ambulans 119!
5. STRUKTUR RESPON:
   - Evaluasi Awal & Empati.
   - Penjelasan Klinis & Rujukan Resmi Ber-hyperlink.
   - Panduan Perawatan di Rumah & Keamanan Obat.
   - Tanda Bahaya (Kapan Wajib Segera ke IGD).
   - Disclaimer Medis Resmi di penutup.
"""

class GeminiClinicalService:
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or get_settings().GEMINI_API_KEY
        self.embed_model = "gemini-embedding-001"
        self.candidate_chat_models = ["gemini-3-flash-preview", "gemini-3.5-flash", "gemini-flash-latest"]

    def generate_embedding(self, text: str) -> List[float]:
        """Menghasilkan vektor embedding 768 dimensi via gemini-embedding-001."""
        endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{self.embed_model}:embedContent?key={self.api_key}"
        payload = {
            "content": {"parts": [{"text": text}]},
            "outputDimensionality": 768
        }
        data_bytes = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(
            endpoint,
            data=data_bytes,
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        try:
            with urllib.request.urlopen(req, timeout=12) as resp:
                res_json = json.loads(resp.read().decode("utf-8"))
                return res_json.get("embedding", {}).get("values", [])
        except Exception as e:
            logger.error("Gagal menghasilkan embedding Gemini: %s", e)
            raise ThirdPartyServiceError(f"Gagal generate embedding: {e}")

    def generate_clinical_response(
        self,
        user_message: str,
        context_chunks: List[MedicalKnowledgeChunk],
        history: Optional[List[dict]] = None
    ) -> str:
        """Menghasilkan jawaban anamnesis klinis dengan grounding RAG KMK 1186."""
        # Format konteks pengetahuan medis resmi
        context_text = ""
        if context_chunks:
            context_text = "REFERENSI PANDUAN PRAKTIK KLINIS RESMI KEMENKES RI (KMK 1186/2022):\n"
            for idx, c in enumerate(context_chunks, 1):
                context_text += (
                    f"[{idx}] Penyakit: {c.disease_name} (ICD-10: {c.icd_10_code})\n"
                    f"    Kategori: {c.topic_category} | Sumber: {c.source_title}, {c.source_chapter}, Halaman {c.page_number}\n"
                    f"    Tautan: {c.source_url}\n"
                    f"    Isi Pedoman: {c.content_chunk}\n\n"
                )

        full_prompt = f"{CLINICAL_SYSTEM_PROMPT}\n\n{context_text}\nPERTANYAAN/KELUHAN PASIEN:\n{user_message}"

        payload = {
            "contents": [
                {
                    "parts": [{"text": full_prompt}]
                }
            ],
            "generationConfig": {
                "temperature": 0.25,
                "maxOutputTokens": 1024
            }
        }
        data_bytes = json.dumps(payload).encode("utf-8")

        for model_name in self.candidate_chat_models:
            endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={self.api_key}"
            req = urllib.request.Request(
                endpoint,
                data=data_bytes,
                headers={"Content-Type": "application/json"},
                method="POST"
            )
            try:
                with urllib.request.urlopen(req, timeout=15) as resp:
                    res_json = json.loads(resp.read().decode("utf-8"))
                    candidates = res_json.get("candidates", [])
                    if candidates and "content" in candidates[0]:
                        parts = candidates[0]["content"].get("parts", [])
                        if parts and "text" in parts[0]:
                            return parts[0]["text"].strip()
            except Exception as e:
                logger.warning("Model %s gagal atau timeout (%s), mencoba model alternatif...", model_name, e)
                continue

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

        items_desc = []
        has_panic = False
        for item in abnormal_items:
            if isinstance(item, dict):
                name = item.get("test_name", "")
                val = item.get("extracted_value", "")
                unit = item.get("unit", "")
                stat = item.get("status", "")
                stat_val = stat.value if hasattr(stat, "value") else str(stat)
                is_p = bool(item.get("is_panic", False))
            else:
                name = getattr(item, "test_name", "")
                val = getattr(item, "extracted_value", "")
                unit = getattr(item, "unit", "")
                stat = getattr(item, "status", "")
                stat_val = stat.value if hasattr(stat, "value") else str(stat)
                is_p = bool(getattr(item, "is_panic", False))

            if is_p or stat_val == "panic":
                has_panic = True
                items_desc.append(f"- {name}: {val} {unit} [NILAI KRITIS / GAWAT DARURAT]")
            else:
                items_desc.append(f"- {name}: {val} {unit} [{stat_val.upper()}]")

        items_str = "\n".join(items_desc)


        context_text = ""
        if context_chunks:
            context_text = "REFERENSI RESMI PEDOMAN INTERPRETASI DATA KLINIK KEMENKES RI:\n"
            for idx, c in enumerate(context_chunks, 1):
                context_text += (
                    f"[{idx}] Parameter: {c.disease_name} (LOINC: {c.icd_10_code})\n"
                    f"    Sumber: {c.source_title}, {c.source_chapter}, Halaman {c.page_number}\n"
                    f"    Tautan: {c.source_url}\n"
                    f"    Pedoman: {c.content_chunk}\n\n"
                )

        prompt = (
            "Anda adalah Asisten Dokter MediCore AI. Buat penjelasan singkat, ramah pasien, "
            "dan mudah dipahami untuk hasil tes laboratorium darah berikut (maksimal 3 paragraf pendek, <200 token).\n\n"
            f"{context_text}"
            f"Daftar Nilai Di Luar Batas Rujukan:\n{items_str}\n\n"
            "Aturan respon:\n"
            "1. Jelaskan arti klinis secara umum tanpa memberikan diagnosis pasti yang menakut-nakuti.\n"
            "2. Berikan saran pola hidup atau anjuran pemeriksaan lanjutan yang relevan.\n"
        )
        if has_panic:
            prompt += "3. PERINGATAN KERAS: Terdapat nilai kritis (panic value). Pasien WAJIB segera periksa ke IGD Rumah Sakit atau dokter spesialis hari ini juga!\n"
        prompt += (
            "4. WAJIB sertakan rujukan resmi Kemenkes RI sebagai tautan aktif Markdown "
            "(misal: [Pedoman Interpretasi Data Klinik Kemenkes RI, Bab ..., Hal. ...] (URL rujukan)).\n"
            "5. Cantumkan disclaimer medis singkat di akhir."
        )

        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.2,
                "maxOutputTokens": 350
            }
        }

        data_bytes = json.dumps(payload).encode("utf-8")

        for model_name in self.candidate_chat_models:
            endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={self.api_key}"
            req = urllib.request.Request(
                endpoint,
                data=data_bytes,
                headers={"Content-Type": "application/json"},
                method="POST"
            )
            try:
                with urllib.request.urlopen(req, timeout=12) as resp:
                    res_json = json.loads(resp.read().decode("utf-8"))
                    candidates = res_json.get("candidates", [])
                    if candidates and "content" in candidates[0]:
                        parts = candidates[0]["content"].get("parts", [])
                        if parts and "text" in parts[0]:
                            return parts[0]["text"].strip()
            except Exception as e:
                logger.warning("Gemini lab interpretation timeout/error on %s: %s", model_name, e)
                continue

        # Fallback deterministik jika Gemini offline
        if has_panic:
            return (
                f"PERHATIAN: Ditemukan nilai kritis gawat darurat (Kemenkes) pada pemeriksaan lab Anda:\n{items_str}\n"
                "Sangat disarankan segera berkonsultasi ke Instalasi Gawat Darurat (IGD) rumah sakit terdekat."
            )
        return (
            f"Hasil laboratorium menunjukkan beberapa parameter di luar rentang normal:\n{items_str}\n"
            "Silakan konsultasikan hasil ini dengan dokter untuk evaluasi klinis lebih lanjut."
        )

