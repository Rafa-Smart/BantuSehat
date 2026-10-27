from typing import List
from app.application.dtos.chat_dtos import ClinicalChatInput, ClinicalChatOutput
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.domain.entities.medical_knowledge import ClinicalCitation, MedicalKnowledgeChunk
from app.domain.entities.triage import TriageFinding, TriageUrgency
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.repositories.base_triage_repository import BaseTriageRepository
from app.infrastructure.ai.gemini_clinical_service import GeminiClinicalService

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
        gemini_service: GeminiClinicalService
    ):
        self._triage_use_case = triage_use_case
        self._knowledge_repo = knowledge_repo
        self._triage_repo = triage_repo
        self._gemini_service = gemini_service

    async def execute(self, inp: ClinicalChatInput) -> ClinicalChatOutput:
        # 1. PRE-LLM EMERGENCY GATE (Pencegahan Risiko Kematian Pasien)
        triage_input = TriageEvaluationInput(
            user_id=inp.user_id,
            chief_complaint=inp.message,
            duration_days=inp.duration_days,
            pain_scale=inp.pain_scale
        )
        triage_res = await self._triage_use_case.execute(triage_input)

        consultation_id = inp.consultation_id or triage_res.session_id

        # Simpan pesan user ke audit log database (resilient jika faskes/profile belum terdaftar)
        try:
            await self._knowledge_repo.save_chat_message(
                consultation_id=consultation_id,
                sender="user",
                message_text=inp.message,
                citation_metadata=[]
            )
        except Exception:
            pass

        if triage_res.is_emergency:
            # Short-circuit: Langsung berikan peringatan darurat medis 119
            emergency_reply = (
                "🚨 **PERINGATAN KEDARURATAN MEDIS (KODE MERAH)** 🚨\n\n"
                f"{triage_res.emergency_instruction}\n\n"
                f"**Tindakan Wajib Segera:**\n{triage_res.recommended_action}\n\n"
                "⚠️ *Jangan menunda atau menunggu keluhan bertambah berat. Segera hubungi fasilitas darurat terdekat.*"
            )
            citations = [
                ClinicalCitation(
                    source_title=c,
                    source_chapter="Protokol Kegawatdaruratan Medis Faskes Primer",
                    page_number=1,
                    source_url="https://jdih.kemkes.go.id"
                )
                for c in triage_res.cited_guidelines
            ]
            await self._knowledge_repo.save_chat_message(
                consultation_id=consultation_id,
                sender="ai",
                message_text=emergency_reply,
                citation_metadata=[{"source": c.source_title, "chapter": c.source_chapter} for c in citations]
            )
            return ClinicalChatOutput(
                consultation_id=consultation_id,
                reply=emergency_reply,
                urgency=TriageUrgency.RED,
                is_emergency=True,
                emergency_instruction=triage_res.emergency_instruction,
                citations=citations
            )

        # 2. RETRIEVAL PENGETAHUAN KLINIS (RAG KMK 1186/2022)
        try:
            query_vec = self._gemini_service.generate_embedding(inp.message)
            matched_chunks = await self._knowledge_repo.match_guidelines(
                query_embedding=query_vec,
                match_threshold=0.40,
                match_count=4
            )
        except Exception:
            matched_chunks = []

        # 3. GENERASI RESPON KLINIS DENGAN GROUNDING GEMINI
        ai_reply = self._gemini_service.generate_clinical_response(
            user_message=inp.message,
            context_chunks=matched_chunks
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
        except Exception:
            pass

        return ClinicalChatOutput(
            consultation_id=consultation_id,
            reply=ai_reply,
            urgency=triage_res.urgency,
            is_emergency=False,
            emergency_instruction=None,
            citations=citations
        )
