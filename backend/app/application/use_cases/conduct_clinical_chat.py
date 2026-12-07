import asyncio
import inspect
import json
import logging
import re
from typing import AsyncIterator, Dict, List, Optional, Set, Tuple

from app.application.dtos.chat_dtos import (
    ChatFollowUpQuestion,
    ChatSuggestedAction,
    ChatThinkingStep,
    ClinicalChatInput,
    ClinicalChatOutput,
)
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.domain.entities.medical_knowledge import ClinicalCitation, MedicalKnowledgeChunk
from app.domain.entities.triage import TriageUrgency
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.repositories.base_triage_repository import BaseTriageRepository
from app.domain.services.clinical_context_pack import (
    detect_fact_keys,
    filter_unknown_questions,
    text_similarity,
)
from app.domain.services.crisis_detector import detect_self_harm_crisis

logger = logging.getLogger(__name__)

_ALLOWED_INPUT_TYPES = {"single", "multi", "scale", "duration", "text"}

from app.application.use_cases.clinical_chat.helpers_mixin import ClinicalChatHelpersMixin


class ConductClinicalChatUseCase(ClinicalChatHelpersMixin):
    """
    Fat Use Case: Mengorkestrasi anamnesis klinis multi-turn terpercaya:
    1. Context Pack & Dedup: Menggabungkan hasil skrining, klarifikasi sebelumnya, dan riwayat chat.
    2. Pre-LLM Emergency Gate: Intersepsi tanda bahaya vital (Ambulans 119) tanpa latensi LLM.
    3. Hybrid RAG Retrieval: Mencari referensi panduan praktik klinis KMK 1186/2022 (threshold bertahap).
    4. Grounded LLM Generation: Memberikan rekomendasi medis empatik, mode Dalami (anti-ulang),
       dan pertanyaan klarifikasi interaktif tanpa pernah menolak "data belum cukup".
    5. Progressive Thinking Steps & Audit Trail Persistence.
    """

    def __init__(
        self,
        triage_use_case: EvaluateTriageUseCase,
        knowledge_repo: BaseKnowledgeRepository,
        triage_repo: BaseTriageRepository,
        gemini_service: BaseClinicalAIService,
    ):
        self._triage_use_case = triage_use_case
        self._knowledge_repo = knowledge_repo
        self._triage_repo = triage_repo
        self._gemini_service = gemini_service

    async def execute(self, inp: ClinicalChatInput) -> ClinicalChatOutput:
        final_output: Optional[ClinicalChatOutput] = None
        async for event in self.execute_stream(inp):
            if event["type"] == "final":
                final_output = event["output"]
        if final_output is None:
            raise RuntimeError("Alur chat klinis selesai tanpa menghasilkan output.")
        return final_output

    async def execute_stream(self, inp: ClinicalChatInput) -> AsyncIterator[Dict]:
        """Menjalankan alur anamnesis klinis sambil memancarkan progres langkah berpikir."""
        if not inp.message.strip():
            raise ValueError("Pesan keluhan tidak boleh kosong.")
        if len(inp.message) > 4000:
            raise ValueError("Pesan keluhan maksimal 4.000 karakter.")

        completed_steps: List[ChatThinkingStep] = []

        def _make_step(step_id: str, label: str, status: str, detail: Optional[str] = None) -> Dict:
            step = ChatThinkingStep(id=step_id, label=label, status=status, detail=detail)
            if status == "done":
                completed_steps.append(step)
            return {"type": "step", "step": step}

        is_deepen = inp.mode == "deepen" or self._is_deepen_message(inp.message)
        next_deepen_round = max(1, inp.deepen_round) if is_deepen else 0

        # LANGKAH 1: KONTEKS KELUHAN & SKRINING
        yield _make_step(
            "context",
            "Membaca konteks keluhan & hasil skrining",
            "active",
            "Mengumpulkan riwayat sesi dan fakta skrining agar tidak mengulang pertanyaan.",
        )

        effective_duration, effective_pain = self._resolve_effective_parameters(inp)
        history: List[dict] = []
        history_loaded_ok = True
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
                history_loaded_ok = False

        known_keys, asked_keys, known_texts = self._collect_known_context(
            inp, history, effective_duration, effective_pain
        )
        previous_ai_reply = self._last_ai_reply(history)

        context_parts = []
        if inp.screening_context is not None:
            if inp.screening_context.context_type in ("early_detection", "scanner"):
                context_parts.append(
                    f"Hasil Deteksi Dini: {inp.screening_context.module_title}"
                )
            else:
                context_parts.append(
                    f"Skrining {inp.screening_context.module_title} (risiko {inp.screening_context.risk_level})"
                )
        if inp.clarification_answers:
            context_parts.append(f"{len(inp.clarification_answers)} jawaban klarifikasi")
        if history:
            context_parts.append(f"{len(history)} pesan sebelumnya")
        context_detail = (
            ", ".join(context_parts)
            if context_parts
            else "Keluhan baru dari pasien siap dianalisis."
        )
        yield _make_step(
            "context",
            "Membaca konteks keluhan & hasil skrining",
            "done",
            context_detail,
        )

        # LANGKAH 2: PRE-LLM EMERGENCY GATE
        yield _make_step(
            "triage",
            "Memeriksa tanda bahaya & triase awal",
            "active",
            "Mengecek gejala gawat darurat secara deterministik sebelum analisis AI.",
        )

        combined_complaint = self._build_triage_complaint(inp, history)
        triage_input = TriageEvaluationInput(
            user_id=inp.user_id,
            chief_complaint=combined_complaint,
            duration_days=effective_duration,
            pain_scale=effective_pain,
            consultation_id=inp.consultation_id,
        )
        triage_res = await self._triage_use_case.execute(triage_input)

        consultation_id = inp.consultation_id or triage_res.session_id
        conversation_persisted = bool(consultation_id) and history_loaded_ok

        if consultation_id:
            try:
                await self._knowledge_repo.save_chat_message(
                    consultation_id=consultation_id,
                    sender="user",
                    message_text=inp.message,
                    citation_metadata=[],
                )
            except Exception as exc:
                logger.warning("Pesan pasien gagal disimpan ke audit trail (%s).", type(exc).__name__)
                conversation_persisted = False

        crisis_res = detect_self_harm_crisis(inp.message)
        if crisis_res.detected:
            yield _make_step(
                "triage",
                "Memeriksa keselamatan & tanda krisis darurat",
                "done",
                "Terdeteksi indikasi krisis keselamatan diri — prioritas dukungan darurat 119 (tekan 8).",
            )
            crisis_reply = (
                "🆘 **DUKUNGAN DARURAT KRISIS — KAMU TIDAK SENDIRIAN** 🆘\n\n"
                "Saya mendengar bahwa kamu sedang berada dalam situasi yang sangat berat. "
                "Keselamatanmu adalah yang paling utama saat ini.\n\n"
                "**Langkah Segera:**\n"
                "1. **Hubungi Layanan Darurat Kemenkes 119 (tekan 8)** atau layanan konseling krisis terdekat.\n"
                "2. **Jangan sendirian** — segera hubungi keluarga, sahabat, atau orang terpercaya di dekatmu.\n"
                "3. Jika kamu sudah mengaktifkan kontak darurat Telegram di BantuSehat, "
                "notifikasi darurat akan segera disiapkan dengan hitungan mundur yang bisa dibatalkan."
            )
            if consultation_id:
                try:
                    await self._knowledge_repo.save_chat_message(
                        consultation_id=consultation_id,
                        sender="ai",
                        message_text=crisis_reply,
                        citation_metadata=[],
                    )
                except Exception as exc:
                    logger.warning("Respons krisis gagal disimpan ke audit trail (%s).", type(exc).__name__)
                    conversation_persisted = False
            yield {
                "type": "final",
                "output": ClinicalChatOutput(
                    consultation_id=consultation_id,
                    reply=crisis_reply,
                    urgency=TriageUrgency.RED,
                    is_emergency=True,
                    emergency_instruction="Segera hubungi 119 (tekan 8) atau orang terdekat yang Anda percaya.",
                    citations=[],
                    conversation_persisted=conversation_persisted,
                    suggested_actions=[
                        ChatSuggestedAction(
                            id="call_119_crisis",
                            label="Hubungi 119 (Tekan 8)",
                            kind="emergency_call",
                            tone="danger",
                            href="tel:119",
                        ),
                        ChatSuggestedAction(
                            id="open_sos_page",
                            label="Buka Halaman Darurat SOS",
                            kind="navigate",
                            tone="secondary",
                            href="/sos",
                        ),
                    ],
                    thinking_steps=list(completed_steps),
                    deepen_round=next_deepen_round,
                    crisis_detected=True,
                ),
            }
            return

        if triage_res.is_emergency:
            yield _make_step(
                "triage",
                "Memeriksa tanda bahaya & triase awal",
                "done",
                "Terdeteksi tanda kedaruratan medis (Kode Merah) — langsung ke protokol 119.",
            )
            emergency_reply = (
                "🚨 **PERINGATAN KEDARURATAN MEDIS (KODE MERAH)** 🚨\n\n"
                f"{triage_res.emergency_instruction}\n\n"
                f"**Tindakan Wajib Segera:**\n{triage_res.recommended_action}\n\n"
                "⚠️ *Jangan menunda atau menunggu keluhan bertambah berat. Segera hubungi fasilitas darurat terdekat.*"
            )
            citations: List[ClinicalCitation] = []
            if consultation_id:
                try:
                    await self._knowledge_repo.save_chat_message(
                        consultation_id=consultation_id,
                        sender="ai",
                        message_text=emergency_reply,
                        citation_metadata=[],
                    )
                except Exception as exc:
                    logger.warning("Respons darurat gagal disimpan ke audit trail (%s).", type(exc).__name__)
                    conversation_persisted = False
            yield {
                "type": "final",
                "output": ClinicalChatOutput(
                    consultation_id=consultation_id,
                    reply=emergency_reply,
                    urgency=TriageUrgency.RED,
                    is_emergency=True,
                    emergency_instruction=triage_res.emergency_instruction,
                    citations=citations,
                    conversation_persisted=conversation_persisted,
                    suggested_actions=[
                        ChatSuggestedAction(
                            id="call_119",
                            label="Hubungi 119 / IGD",
                            kind="emergency_call",
                            tone="danger",
                            href="tel:119",
                        ),
                        ChatSuggestedAction(
                            id="open_radar_igd",
                            label="Cari Faskes / IGD Terdekat",
                            kind="navigate",
                            tone="secondary",
                            href="/app/radar",
                        ),
                    ],
                    thinking_steps=list(completed_steps),
                    deepen_round=next_deepen_round,
                ),
            }
            return

        urgency_desc = {
            TriageUrgency.GREEN: "Risiko awal rendah (pemantauan mandiri).",
            TriageUrgency.YELLOW: "Perlu perhatian / evaluasi dokter bila menetap.",
            TriageUrgency.UNKNOWN: "Tidak ada tanda darurat; menggali detail gejala.",
        }.get(triage_res.urgency, "Tidak ditemukan tanda gawat darurat.")
        yield _make_step(
            "triage",
            "Memeriksa tanda bahaya & triase awal",
            "done",
            urgency_desc,
        )

        # LANGKAH 3: RETRIEVAL PENGETAHUAN KLINIS (RAG KMK 1186/2022)
        yield _make_step(
            "knowledge",
            "Mencari rujukan klinis Kemenkes & WHO",
            "active",
            "Menyelaraskan keluhan dengan panduan praktik klinis resmi.",
        )

        rag_query = self._build_rag_query(inp, history, is_deepen=is_deepen)
        matched_chunks: List[MedicalKnowledgeChunk] = []
        retrieval_unavailable = False
        try:
            query_vec = await asyncio.to_thread(self._gemini_service.generate_embedding, rag_query)
            matched_chunks = await self._knowledge_repo.match_guidelines(
                query_embedding=query_vec,
                match_threshold=0.65,
                match_count=4,
            )
            if not matched_chunks:
                matched_chunks = await self._knowledge_repo.match_guidelines(
                    query_embedding=query_vec,
                    match_threshold=0.50,
                    match_count=4,
                )
        except Exception as exc:
            logger.warning("Rujukan klinis gagal dimuat (%s).", type(exc).__name__)
            matched_chunks = []
            retrieval_unavailable = True

        knowledge_detail = (
            f"Menemukan {len(matched_chunks)} rujukan klinis yang relevan."
            if matched_chunks
            else "Belum ada rujukan spesifik; menyusun panduan triase aman & pertanyaan klarifikasi."
        )
        yield _make_step(
            "knowledge",
            "Mencari rujukan klinis Kemenkes & WHO",
            "done",
            knowledge_detail,
        )

        # LANGKAH 4: GENERASI RESPON KLINIS (+ ANTI-REPETISI MODE DALAMI)
        analysis_label = (
            f"Mendalami analisis & kemungkinan diferensial (ronde {next_deepen_round})"
            if is_deepen
            else "Menganalisis keluhan & menyusun panduan aman"
        )
        yield _make_step(
            "analysis",
            analysis_label,
            "active",
            "Menyusun penilaian awal, langkah aman di rumah, dan tanda bahaya.",
        )

        screening_payload = self._serialize_screening_context(inp)
        clinical_context_payload = {
            "mode": "deepen" if is_deepen else "standard",
            "deepen_round": next_deepen_round,
            "known_facts": sorted(known_keys),
            "clarification_answers": [
                {
                    "question_id": ca.question_id,
                    "question": ca.question,
                    "answer": ca.answer,
                }
                for ca in inp.clarification_answers
            ],
            "previous_ai_reply": previous_ai_reply if is_deepen else None,
        }

        ai_reply = ""
        extracted_questions: List[ChatFollowUpQuestion] = []
        used_chunks: List[MedicalKnowledgeChunk] = []

        try:
            raw_ai_reply = await self._invoke_ai_service(
                user_message=inp.message,
                context_chunks=matched_chunks,
                history=history,
                screening_context=screening_payload,
                clinical_context=clinical_context_payload,
            )
            if is_deepen and previous_ai_reply and text_similarity(raw_ai_reply, previous_ai_reply) >= 0.60:
                retry_context = dict(clinical_context_payload)
                retry_context["novelty_retry"] = True
                try:
                    retried = await self._invoke_ai_service(
                        user_message=inp.message,
                        context_chunks=matched_chunks,
                        history=history,
                        screening_context=screening_payload,
                        clinical_context=retry_context,
                    )
                    if retried and retried.strip():
                        raw_ai_reply = retried
                except Exception as retry_exc:
                    logger.info("Retry novelty Dalami dilewati (%s).", type(retry_exc).__name__)

            parsed_text, extracted_questions = self._parse_ai_reply_and_questions(raw_ai_reply)
            ai_reply, used_chunks = self._sanitize_and_bind_citations(parsed_text, matched_chunks)
            if not ai_reply:
                limitation = (
                    "Rujukan klinis belum dapat dimuat saat ini."
                    if retrieval_unavailable
                    else "Panduan sementara disusun dari data triase yang tersedia."
                )
                ai_reply = self._build_safe_fallback_reply(inp, triage_res, limitation)
                used_chunks = []
        except Exception as exc:
            logger.info("Jawaban berbasis AI tidak tersedia (%s); memakai panduan triase aman.", type(exc).__name__)
            limitation = (
                "Layanan analisis AI sedang sibuk; berikut panduan triase awal yang tetap aman untuk Anda ikuti."
            )
            ai_reply = self._build_safe_fallback_reply(inp, triage_res, limitation)
            used_chunks = []
            extracted_questions = []

        yield _make_step(
            "analysis",
            analysis_label,
            "done",
            f"Jawaban selesai disusun dengan {len(used_chunks)} sitasi terverifikasi."
            if used_chunks
            else "Penilaian awal, langkah aman di rumah, dan tanda bahaya siap.",
        )

        # LANGKAH 5: KLARIFIKASI DEDUPLIKASI & LANGKAH LANJUTAN
        yield _make_step(
            "clarification",
            "Menyiapkan klarifikasi interaktif & langkah lanjutan",
            "active",
            "Menyaring pertanyaan agar tidak mengulang data skrining/chat yang sudah diketahui.",
        )

        follow_up_questions = self._augment_and_dedup_follow_up_questions(
            inp,
            extracted_questions,
            known_keys=known_keys,
            asked_keys=asked_keys,
            known_texts=known_texts,
            effective_duration=effective_duration,
            effective_pain=effective_pain,
            triage_urgency=triage_res.urgency,
        )
        suggested_actions = self._build_suggested_actions(
            inp,
            current_deepen_round=next_deepen_round,
        )

        clarif_detail = (
            f"Menyiapkan {len(follow_up_questions)} pertanyaan klarifikasi cepat (tanpa duplikasi)."
            if follow_up_questions
            else "Data sudah memadai; rekomendasi tindak lanjut siap."
        )
        yield _make_step(
            "clarification",
            "Menyiapkan klarifikasi interaktif & langkah lanjutan",
            "done",
            clarif_detail,
        )

        # PARSING & FORMATTING SITASI
        citations: List[ClinicalCitation] = [
            ClinicalCitation(
                source_title=c.source_title,
                source_chapter=c.source_chapter,
                page_number=c.page_number,
                source_url=c.source_url,
            )
            for c in used_chunks
        ]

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
                            "source_url": c.source_url,
                        }
                        for c in citations
                    ],
                    interaction_metadata={
                        "follow_up_questions": [
                            {
                                "id": q.id, "question": q.question,
                                "options": list(q.options), "allow_custom": q.allow_custom,
                                "custom_placeholder": q.custom_placeholder,
                                "input_type": q.input_type,
                            }
                            for q in follow_up_questions
                        ],
                        "suggested_actions": [
                            {
                                "id": a.id, "label": a.label, "kind": a.kind,
                                "tone": a.tone, "reply_text": a.reply_text,
                                "patch_pain_scale": a.patch_pain_scale,
                                "patch_duration_days": a.patch_duration_days,
                                "href": a.href, "deepen_round": a.deepen_round,
                            }
                            for a in suggested_actions
                        ],
                        "deepen_round": next_deepen_round,
                    },
                )
            except Exception as exc:
                logger.warning("Respons asisten gagal disimpan ke audit trail (%s).", type(exc).__name__)
                conversation_persisted = False

        yield {
            "type": "final",
            "output": ClinicalChatOutput(
                consultation_id=consultation_id,
                reply=ai_reply,
                urgency=triage_res.urgency,
                is_emergency=False,
                emergency_instruction=None,
                citations=citations,
                conversation_persisted=conversation_persisted,
                suggested_actions=suggested_actions,
                follow_up_questions=follow_up_questions,
                thinking_steps=list(completed_steps),
                deepen_round=next_deepen_round,
            ),
        }

