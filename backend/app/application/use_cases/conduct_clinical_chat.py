import logging
import re
import asyncio
from typing import List
from app.application.dtos.chat_dtos import ClinicalChatInput, ClinicalChatOutput
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.domain.entities.medical_knowledge import ClinicalCitation, MedicalKnowledgeChunk
from app.domain.entities.triage import TriageFinding, TriageUrgency
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.repositories.base_triage_repository import BaseTriageRepository
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService

logger = logging.getLogger(__name__)

class ConductClinicalChatUseCase:
    """
    Fat Use Case: Mengorkestrasi anamnesis klinis multi-turn terpercaya:
    1. Pre-LLM Emergency Gate: Intersepsi tanda bahaya vital (Ambulans 119) tanpa latensi LLM.
    2. Hybrid RAG Retrieval: Mencari referensi panduan praktik klinis KMK 1186/2022.
    3. Grounded LLM Generation: Memberikan rekomendasi medis empatik dengan sitasi bab & halaman.
    4. Audit Trail Persistence: Menyimpan riwayat percakapan ke Supabase.
    """
    def __init__(
        self,
        triage_use_case: EvaluateTriageUseCase,
        knowledge_repo: BaseKnowledgeRepository,
        triage_repo: BaseTriageRepository,
        gemini_service: BaseClinicalAIService
    ):
        self._triage_use_case = triage_use_case
        self._knowledge_repo = knowledge_repo
        self._triage_repo = triage_repo
        self._gemini_service = gemini_service

    async def execute(self, inp: ClinicalChatInput) -> ClinicalChatOutput:
        if not inp.message.strip():
            raise ValueError("Pesan keluhan tidak boleh kosong.")
        if len(inp.message) > 4000:
            raise ValueError("Pesan keluhan maksimal 4.000 karakter.")

        # 1. PRE-LLM EMERGENCY GATE (Pencegahan Risiko Kematian Pasien)
        triage_input = TriageEvaluationInput(
            user_id=inp.user_id,
            chief_complaint=inp.message,
            duration_days=inp.duration_days,
            pain_scale=inp.pain_scale,
            consultation_id=inp.consultation_id,
        )
        triage_res = await self._triage_use_case.execute(triage_input)

        consultation_id = inp.consultation_id or triage_res.session_id
        conversation_persisted = bool(consultation_id)

        # Load only prior turns before persisting this message, so the current
        # user message cannot be duplicated in the model's history.
        history = []
        if inp.consultation_id:
            try:
                previous_messages = await self._knowledge_repo.get_consultation_messages(
                    inp.consultation_id
                )
                history = [
                    {
                        "role": "user" if message.sender == "user" else "model",
                        "text": message.message_text[:1000],
                    }
                    for message in previous_messages[-12:]
                ]
            except Exception as exc:
                logger.warning("Riwayat chat tidak tersedia (%s).", type(exc).__name__)
                conversation_persisted = False

        if consultation_id:
            try:
                await self._knowledge_repo.save_chat_message(
                    consultation_id=consultation_id,
                    sender="user",
                    message_text=inp.message,
                    citation_metadata=[]
                )
            except Exception as exc:
                logger.warning("Pesan pasien gagal disimpan ke audit trail (%s).", type(exc).__name__)
                conversation_persisted = False

        if triage_res.is_emergency:
            # Short-circuit: Langsung berikan peringatan darurat medis 119
            emergency_reply = (
                "🚨 **PERINGATAN KEDARURATAN MEDIS (KODE MERAH)** 🚨\n\n"
                f"{triage_res.emergency_instruction}\n\n"
                f"**Tindakan Wajib Segera:**\n{triage_res.recommended_action}\n\n"
                "⚠️ *Jangan menunda atau menunggu keluhan bertambah berat. Segera hubungi fasilitas darurat terdekat.*"
            )
            citations: List[ClinicalCitation] = []
            # Audit persistence must never block a safety response. The patient
            # still needs the emergency instruction if Supabase is unavailable.
            if consultation_id:
                try:
                    await self._knowledge_repo.save_chat_message(
                        consultation_id=consultation_id,
                        sender="ai",
                        message_text=emergency_reply,
                        citation_metadata=[{"source": c.source_title, "chapter": c.source_chapter} for c in citations]
                    )
                except Exception as exc:
                    logger.warning("Respons darurat gagal disimpan ke audit trail (%s).", type(exc).__name__)
                    conversation_persisted = False
            return ClinicalChatOutput(
                consultation_id=consultation_id,
                reply=emergency_reply,
                urgency=TriageUrgency.RED,
                is_emergency=True,
                emergency_instruction=triage_res.emergency_instruction,
                citations=citations,
                conversation_persisted=conversation_persisted,
            )

        # 2. RETRIEVAL PENGETAHUAN KLINIS (RAG KMK 1186/2022)
        retrieval_unavailable = False
        try:
            query_vec = await asyncio.to_thread(self._gemini_service.generate_embedding, inp.message)
            matched_chunks = await self._knowledge_repo.match_guidelines(
                query_embedding=query_vec,
                match_threshold=0.65,
                match_count=4
            )
        except Exception as exc:
            logger.warning("Rujukan klinis gagal dimuat (%s).", type(exc).__name__)
            matched_chunks = []
            retrieval_unavailable = True

        # 3. GENERASI RESPON KLINIS DENGAN GROUNDING GEMINI.
        # Bila Gemini belum dikonfigurasi atau sedang gagal, tetap kembalikan
        # panduan triase yang aman agar chat tidak mati hanya karena provider AI.
        if not matched_chunks:
            limitation = (
                "Rujukan klinis yang telah disetujui belum tersedia untuk keluhan ini."
                if not retrieval_unavailable
                else "Rujukan klinis belum dapat dimuat saat ini."
            )
            ai_reply = self._build_safe_fallback_reply(inp.message, triage_res, limitation)
            matched_chunks = []
        else:
            try:
                ai_reply = await asyncio.to_thread(
                    self._gemini_service.generate_clinical_response,
                    user_message=inp.message,
                    context_chunks=matched_chunks,
                    history=history,
                )
                # The model is never allowed to invent clickable source URLs.
                allowed_urls = {citation.source_url for citation in matched_chunks}
                ai_reply = re.sub(
                    r"\[([^\]]+)\]\((https?://[^)]+)\)",
                    lambda match: match.group(1) if match.group(2) not in allowed_urls else match.group(1),
                    ai_reply,
                )
                ai_reply = re.sub(r"https?://\S+", "", ai_reply).strip()
                cited_indices = []
                for raw_index in re.findall(r"\[R(\d+)\]", ai_reply):
                    index = int(raw_index) - 1
                    if 0 <= index < len(matched_chunks) and index not in cited_indices:
                        cited_indices.append(index)
                if not ai_reply or not cited_indices:
                    ai_reply = self._build_safe_fallback_reply(
                        inp.message,
                        triage_res,
                        "Jawaban AI tidak menyertakan rujukan yang dapat diverifikasi.",
                    )
                    matched_chunks = []
                else:
                    # Keep only evidence the model explicitly referenced and
                    # renumber it so the visible [R#] markers match UI order.
                    citation_numbers = {
                        original_index + 1: display_index + 1
                        for display_index, original_index in enumerate(cited_indices)
                    }
                    ai_reply = re.sub(
                        r"\[R(\d+)\]",
                        lambda match: (
                            f"[R{citation_numbers[int(match.group(1))]}]"
                            if int(match.group(1)) in citation_numbers
                            else ""
                        ),
                        ai_reply,
                    )
                    matched_chunks = [matched_chunks[index] for index in cited_indices]
            except Exception as exc:
                logger.info("Jawaban berbasis sumber tidak tersedia (%s).", type(exc).__name__)
                ai_reply = self._build_safe_fallback_reply(
                    inp.message,
                    triage_res,
                    "Layanan AI sedang tidak tersedia.",
                )
                matched_chunks = []

        if triage_res.urgency == TriageUrgency.UNKNOWN:
            ai_reply = (
                f"**Penilaian urgensi belum lengkap.** {triage_res.recommended_action}\n\n"
                f"{ai_reply}"
            )

        # 4. PARSING & FORMATTING SITASI
        citations: List[ClinicalCitation] = [
            ClinicalCitation(
                source_title=c.source_title,
                source_chapter=c.source_chapter,
                page_number=c.page_number,
                source_url=c.source_url
            )
            for c in matched_chunks
        ]
        # Simpan pesan AI ke audit trail database (resilient)
        if consultation_id:
            try:
                await self._knowledge_repo.save_chat_message(
                    consultation_id=consultation_id,
                    sender="ai",
                    message_text=ai_reply,
                    citation_metadata=[
                        {
                            "source_title": c.source_title,
                            "source_chapter": c.source_chapter,
                            "page_number": c.page_number,
                            "source_url": c.source_url
                        }
                        for c in citations
                    ]
                )
            except Exception as exc:
                logger.warning("Respons asisten gagal disimpan ke audit trail (%s).", type(exc).__name__)
                conversation_persisted = False

        return ClinicalChatOutput(
            consultation_id=consultation_id,
            reply=ai_reply,
            urgency=triage_res.urgency,
            is_emergency=False,
            emergency_instruction=None,
            citations=citations,
            conversation_persisted=conversation_persisted,
        )

    @staticmethod
    def _build_safe_fallback_reply(message: str, triage_res, limitation: str) -> str:
        """Panduan triase aman saat rujukan atau provider generatif tidak tersedia."""
        urgency_label = {
            TriageUrgency.GREEN: "pemantauan mandiri dengan perhatian",
            TriageUrgency.YELLOW: "evaluasi dokter dalam 24 jam",
            TriageUrgency.UNKNOWN: "belum dapat ditentukan karena informasi belum lengkap",
            TriageUrgency.RED: "darurat; hubungi 119 atau menuju IGD sekarang",
        }.get(triage_res.urgency, "belum dapat ditentukan")
        return (
            f"Terima kasih. {limitation} Saya hanya dapat memberikan panduan triase awal yang aman.\n\n"
            f"Keluhan: {message.strip()}\n"
            f"Prioritas awal: {urgency_label}.\n\n"
            f"Langkah yang disarankan: {triage_res.recommended_action}\n\n"
            "Jika muncul sesak napas berat, nyeri dada, penurunan kesadaran, "
            "kejang, atau perdarahan hebat, segera hubungi 119 atau menuju IGD.\n\n"
            "Panduan ini bukan diagnosis dan tidak menggantikan pemeriksaan dokter."
        )
