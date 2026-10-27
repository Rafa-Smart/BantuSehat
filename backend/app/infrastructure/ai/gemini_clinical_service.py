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
Tugas utama Anda adalah membantu skrining awal dan anamnesis keluhan medis pasien berdasarkan Panduan Praktik Klinis Fasilitas Pelayanan Kesehatan Tingkat Pertama (KMK No. HK.01.07/MENKES/1186/2022 Kementerian Kesehatan Republik Indonesia).

PRINSIP WAJIB:
1. EMPATI & BAHASA: Gunakan Bahasa Indonesia yang hangat, empatik, jelas, dan mudah dipahami oleh masyarakat umum tanpa jargon medis berbelit-belit.
2. GROUNDED CLINICAL CITATION: Setiap informasi klinis, kriteria diagnosis, dosis terapi awal, maupun tanda bahaya WAJIB menyertakan rujukan resmi dalam tanda kurung siku, contoh: [KMK 1186/2022, Bab IV, Hal. 91].
3. RED FLAG / TANDA BAHAYA: Bila ada gejala bahaya (misal: nyeri dada menjalar, sesak napas berat, perdarahan spontan, kejang, muntah profus), selalu ingatkan pasien dengan tegas untuk SEGERA ke IGD Rumah Sakit atau hubungi Ambulans 119!
4. KONTRAINDIKASI OBAT: Waspadai kontraindikasi kritis (seperti larangan keras NSAID/Ibuprofen/Aspirin pada suspek Demam Berdarah Dengue).
5. STRUKTUR RESPONS:
   - Evaluasi Awal & Empati (Analisis kemungkinan kondisi secara bersahabat).
   - Penjelasan & Panduan Medis (Grounded dari dokumen referensi resmi).
   - Anjuran Tindakan & Tatalaksana Suportif di Rumah.
   - Kapan Harus Segera ke IGD / Faskes (Red Flags).
   - Disclaimer Medis Resmi Kemenkes di bagian penutup.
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
