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

logger = logging.getLogger(__name__)

_ALLOWED_INPUT_TYPES = {"single", "multi", "scale", "duration", "text"}


class ConductClinicalChatUseCase:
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

    async def _invoke_ai_service(
        self,
        user_message: str,
        context_chunks: List[MedicalKnowledgeChunk],
        history: List[dict],
        screening_context: Optional[dict],
        clinical_context: Optional[dict],
    ) -> str:
        fn = self._gemini_service.generate_clinical_response
        sig = inspect.signature(fn)
        params = sig.parameters
        has_var_kw = any(p.kind == inspect.Parameter.VAR_KEYWORD for p in params.values())

        ai_kwargs: Dict = {
            "user_message": user_message,
            "context_chunks": context_chunks,
            "history": history,
        }
        if screening_context is not None and (has_var_kw or "screening_context" in params):
            ai_kwargs["screening_context"] = screening_context
        if clinical_context is not None and (has_var_kw or "clinical_context" in params):
            ai_kwargs["clinical_context"] = clinical_context

        return await asyncio.to_thread(fn, **ai_kwargs)

    @staticmethod
    def _sanitize_and_bind_citations(
        text: str,
        matched_chunks: List[MedicalKnowledgeChunk],
    ) -> Tuple[str, List[MedicalKnowledgeChunk]]:
        # The model is never allowed to invent clickable source URLs.
        allowed_urls = {c.source_url for c in matched_chunks}
        cleaned = re.sub(
            r"\[([^\]]+)\]\((https?://[^)]+)\)",
            lambda m: m.group(1) if m.group(2) not in allowed_urls else m.group(1),
            text,
        )
        cleaned = re.sub(r"https?://\S+", "", cleaned).strip()

        if not matched_chunks:
            return re.sub(r"\[R\d+\]", "", cleaned).strip(), []

        cited_indices: List[int] = []
        for raw_index in re.findall(r"\[R(\d+)\]", cleaned):
            idx = int(raw_index) - 1
            if 0 <= idx < len(matched_chunks) and idx not in cited_indices:
                cited_indices.append(idx)

        if not cited_indices:
            # Pertahankan jawaban AI yang baik, tapi JANGAN klaim sitasi yang tidak dirujuk.
            return re.sub(r"\[R\d+\]", "", cleaned).strip(), []

        citation_numbers = {
            original_index + 1: display_index + 1
            for display_index, original_index in enumerate(cited_indices)
        }
        renumbered = re.sub(
            r"\[R(\d+)\]",
            lambda m: (
                f"[R{citation_numbers[int(m.group(1))]}]"
                if int(m.group(1)) in citation_numbers
                else ""
            ),
            cleaned,
        )
        return renumbered.strip(), [matched_chunks[i] for i in cited_indices]

    @classmethod
    def _parse_ai_reply_and_questions(
        cls,
        raw_reply: str,
    ) -> Tuple[str, List[ChatFollowUpQuestion]]:
        """Mendukung 2 format: JSON terstruktur penuh atau teks + blok [FOLLOW_UP_JSON]."""
        stripped = (raw_reply or "").strip()
        if not stripped:
            return "", []

        # Cek apakah seluruh output adalah JSON terstruktur (mis. {"answer_markdown": ..., "missing_info": [...]})
        json_candidate = re.sub(r"^```(?:json)?\s*|\s*```$", "", stripped).strip()
        if json_candidate.startswith("{") and json_candidate.endswith("}"):
            try:
                parsed = json.loads(json_candidate)
                if isinstance(parsed, dict) and (
                    "answer_markdown" in parsed or "reply" in parsed
                ):
                    answer = str(parsed.get("answer_markdown") or parsed.get("reply") or "").strip()
                    raw_items = parsed.get("missing_info") or parsed.get("follow_up_questions") or []
                    questions = cls._parse_question_list(raw_items)
                    return answer, questions
            except ValueError:
                pass

        return cls._extract_follow_up_questions(stripped)

    @staticmethod
    def _parse_question_list(data: object) -> List[ChatFollowUpQuestion]:
        if not isinstance(data, list):
            return []
        parsed_questions: List[ChatFollowUpQuestion] = []
        for idx, item in enumerate(data):
            if not isinstance(item, dict):
                continue
            q_text = str(item.get("question", "")).strip()
            if not q_text:
                continue
            raw_opts = item.get("options") or []
            options = [
                str(opt).strip()
                for opt in raw_opts
                if isinstance(opt, (str, int, float)) and str(opt).strip()
            ][:4]
            q_id = str(item.get("id", f"fq_{idx + 1}")).strip() or f"fq_{idx + 1}"
            allow_custom = bool(item.get("allow_custom", True))
            raw_type = str(item.get("input_type", "single")).strip().lower()
            input_type = raw_type if raw_type in _ALLOWED_INPUT_TYPES else "single"
            parsed_questions.append(
                ChatFollowUpQuestion(
                    id=q_id[:48],
                    question=q_text[:240],
                    options=options,
                    allow_custom=allow_custom,
                    input_type=input_type,
                )
            )
            if len(parsed_questions) >= 4:
                break
        return parsed_questions

    @classmethod
    def _extract_follow_up_questions(
        cls,
        raw_reply: str,
    ) -> Tuple[str, List[ChatFollowUpQuestion]]:
        """Memisahkan blok [FOLLOW_UP_JSON]...[/FOLLOW_UP_JSON] dari teks jawaban."""
        pattern = re.compile(
            r"\[FOLLOW_UP_JSON\]\s*(.*?)\s*\[/FOLLOW_UP_JSON\]",
            re.DOTALL | re.IGNORECASE,
        )
        match = pattern.search(raw_reply)
        if not match:
            return raw_reply.strip(), []

        clean_reply = pattern.sub("", raw_reply).strip()
        raw_json = match.group(1).strip()
        raw_json = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_json).strip()

        try:
            data = json.loads(raw_json)
        except ValueError:
            return clean_reply, []

        return clean_reply, cls._parse_question_list(data)

    @staticmethod
    def _is_deepen_message(message: str) -> bool:
        lowered = (message or "").strip().lower()
        return lowered.startswith("saya ingin mendalami penyebab keluhan ini") or lowered.startswith(
            "dalami analisis"
        )

    @staticmethod
    def _last_ai_reply(history: List[dict]) -> Optional[str]:
        for item in reversed(history):
            if item.get("role") == "model" and str(item.get("text", "")).strip():
                return str(item["text"]).strip()
        return None

    @staticmethod
    def _collect_known_context(
        inp: ClinicalChatInput,
        history: List[dict],
        effective_duration: Optional[int],
        effective_pain: Optional[int],
    ) -> Tuple[Set[str], Set[str], List[str]]:
        fact_texts: List[str] = []
        known_texts: List[str] = []
        asked_keys: Set[str] = set()

        if effective_duration is not None:
            fact_texts.append("durasi")
        if effective_pain is not None:
            fact_texts.append("skala nyeri")

        # The current patient message is already known at this turn. Omitting
        # it makes the fallback interviewer ask for details just supplied.
        fact_texts.append(inp.message)

        if inp.screening_context is not None:
            for fact in inp.screening_context.answered_facts:
                fact_texts.append(f"{fact.question_id} {fact.label or ''} {fact.answer_summary}")
                if fact.label:
                    known_texts.append(fact.label)

        for ca in inp.clarification_answers:
            fact_texts.append(f"{ca.question_id} {ca.question or ''} {ca.answer}")
            asked_keys.add(ca.question_id.lower())
            if ca.question:
                known_texts.append(ca.question)

        for msg in history:
            if msg.get("role") == "user":
                fact_texts.append(str(msg.get("text", "")))

        known_keys = detect_fact_keys(fact_texts)
        return known_keys, asked_keys, known_texts

    @staticmethod
    def _resolve_effective_parameters(inp: ClinicalChatInput) -> Tuple[int | None, int | None]:
        ctx = inp.screening_context
        duration = inp.duration_days
        if duration is None and ctx is not None:
            duration = ctx.known_duration_days
        pain = inp.pain_scale
        if pain is None and ctx is not None:
            pain = ctx.known_pain_scale
        return duration, pain

    @staticmethod
    def _extract_patient_history_summary(history: List[dict] | None) -> str:
        if not history:
            return ""
        patient_turns = [
            str(item.get("text", "")).strip()
            for item in history
            if item.get("role") == "user" and str(item.get("text", "")).strip()
        ]
        meaningful = [
            t for t in patient_turns
            if not t.lower().startswith("saya ingin mendalami penyebab keluhan ini")
            and not t.lower().startswith("dalami analisis")
        ]
        selected = meaningful[-3:] if meaningful else patient_turns[-2:]
        return " | ".join(selected)

    @staticmethod
    def _build_triage_complaint(inp: ClinicalChatInput, history: List[dict] | None = None) -> str:
        history_summary = ConductClinicalChatUseCase._extract_patient_history_summary(history)
        clarif = "; ".join(f"{ca.question_id}: {ca.answer}" for ca in inp.clarification_answers)
        parts = [p for p in [history_summary, inp.message, clarif] if p]
        return " | ".join(parts)[:4000]

    @staticmethod
    def _build_rag_query(
        inp: ClinicalChatInput,
        history: List[dict] | None = None,
        is_deepen: bool = False,
    ) -> str:
        ctx = inp.screening_context
        history_summary = ConductClinicalChatUseCase._extract_patient_history_summary(history)
        parts: List[str] = []
        if ctx is not None:
            parts.append(ctx.module_title)
            if ctx.risk_level and ctx.context_type == "screening":
                parts.append(f"Risiko {ctx.risk_level}")
            if ctx.summary_highlight:
                parts.append(ctx.summary_highlight)
            if ctx.scans:
                parts.append("; ".join(scan.label for scan in ctx.scans[:5]))
        if history_summary:
            parts.append(history_summary)
        if inp.clarification_answers:
            parts.append("; ".join(ca.answer for ca in inp.clarification_answers))
        parts.append(inp.message)
        if is_deepen:
            parts.append("diagnosis banding tanda bahaya tatalaksana awal")
        return ". ".join(part.strip() for part in parts if part and part.strip())[:4000]

    @staticmethod
    def _serialize_screening_context(inp: ClinicalChatInput) -> dict | None:
        ctx = inp.screening_context
        if ctx is None:
            return None
        payload: dict = {
            "context_type": ctx.context_type,
            "module_id": ctx.module_id,
            "module_title": ctx.module_title,
            "risk_level": ctx.risk_level,
            "score": ctx.score,
            "summary_highlight": ctx.summary_highlight,
            "recommended_scan_tab": ctx.recommended_scan_tab,
            "known_duration_days": ctx.known_duration_days,
            "known_pain_scale": ctx.known_pain_scale,
            "red_flags": list(ctx.red_flags),
            "triggered_rules": list(ctx.triggered_rules),
            "answered_facts": [
                {
                    "question_id": fact.question_id,
                    "label": fact.label,
                    "answer_summary": fact.answer_summary,
                }
                for fact in ctx.answered_facts
            ],
        }
        if ctx.scans:
            payload["scans"] = [
                {
                    "tab": scan.tab,
                    "label": scan.label,
                    **({"status": scan.status} if scan.status else {}),
                    **({"urgency": scan.urgency} if scan.urgency else {}),
                }
                for scan in ctx.scans
            ]
        return payload

    @staticmethod
    def _augment_and_dedup_follow_up_questions(
        inp: ClinicalChatInput,
        extracted: List[ChatFollowUpQuestion],
        known_keys: Set[str],
        asked_keys: Set[str],
        known_texts: List[str],
        effective_duration: int | None = None,
        effective_pain: int | None = None,
        triage_urgency: TriageUrgency | None = None,
    ) -> List[ChatFollowUpQuestion]:
        """Menyaring pertanyaan duplikat terhadap konteks skrining/riwayat dan melengkapi celah penting."""
        questions = filter_unknown_questions(
            extracted,
            known_keys=known_keys,
            asked_keys=asked_keys,
            known_texts=known_texts,
        )
        existing_text = " ".join(q.question.lower() for q in questions)
        has_screening = (
            inp.screening_context is not None
            and inp.screening_context.context_type in ("screening", "mixed")
        )
        duration_known = effective_duration is not None or "duration" in known_keys
        pain_known = effective_pain is not None or "pain" in known_keys

        has_duration_question = bool(
            re.search(r"\b(berapa lama|durasi|sejak kapan|hari)\b", existing_text)
        )
        if not duration_known and not has_duration_question:
            questions.insert(
                0,
                ChatFollowUpQuestion(
                    id="duration_days",
                    question="Sudah berapa lama keluhan ini Anda rasakan?",
                    options=[
                        "Baru hari ini (< 1 hari)",
                        "1–2 hari",
                        "3–6 hari",
                        "≥ 1 minggu",
                    ],
                    allow_custom=True,
                    input_type="duration",
                ),
            )

        has_pain_question = bool(
            re.search(r"\b(skala nyeri|rasa nyeri|merasakan nyeri|nyeri)\b", existing_text)
        )
        if not has_screening and not pain_known and not has_pain_question:
            questions.append(
                ChatFollowUpQuestion(
                    id="pain_scale",
                    question="Apakah ada rasa nyeri yang mengganggu saat ini?",
                    options=[
                        "Tidak ada nyeri (0)",
                        "Nyeri ringan (1–3)",
                        "Nyeri sedang (4–6)",
                        "Nyeri berat (7–10)",
                    ],
                    allow_custom=True,
                    input_type="scale",
                ),
            )

        if triage_urgency == TriageUrgency.UNKNOWN and not questions:
            questions.append(
                ChatFollowUpQuestion(
                    id="chief_complaint_focus",
                    question="Keluhan utama apa yang paling Anda rasakan saat ini?",
                    options=[
                        "Demam / menggigil",
                        "Batuk / pilek / sesak",
                        "Mual / nyeri perut / diare",
                        "Pusing / lemas / nyeri kepala",
                    ],
                    allow_custom=True,
                    input_type="single",
                ),
            )

        return questions[:2] if has_screening else questions[:4]

    @staticmethod
    def _build_suggested_actions(
        inp: ClinicalChatInput,
        current_deepen_round: int = 0,
    ) -> List[ChatSuggestedAction]:
        """Menghasilkan tombol aksi cabang niat (kontekstual terhadap skrining aktif, maks 4 tombol)."""
        actions: List[ChatSuggestedAction] = []
        ctx = inp.screening_context

        if ctx is not None and ctx.recommended_scan_tab in ("lab", "derma", "wound"):
            scan_labels = {
                "lab": "Lanjut ke LabScan",
                "derma": "Lanjut ke DermaScan",
                "wound": "Lanjut ke WoundScan",
            }
            actions.append(
                ChatSuggestedAction(
                    id=f"scan_{ctx.recommended_scan_tab}",
                    label=scan_labels[ctx.recommended_scan_tab],
                    kind="navigate",
                    tone="primary",
                    href=f"/app/scan?tab={ctx.recommended_scan_tab}",
                )
            )
        else:
            msg_lower = inp.message.lower()
            screening_action = ConductClinicalChatUseCase._match_screening_action(msg_lower)
            if screening_action is not None:
                active_module = ctx.module_id if ctx is not None else None
                if not active_module or screening_action.id != f"screening_{active_module}":
                    actions.append(screening_action)

        next_round = current_deepen_round + 1
        actions.append(
            ChatSuggestedAction(
                id="deepen_symptoms",
                label="Dalami Gejala Lagi",
                kind="quick_reply",
                tone="primary" if not actions else "secondary",
                reply_text=(
                    "Saya ingin mendalami penyebab keluhan ini, langkah aman di rumah, "
                    "dan tanda bahaya yang perlu saya waspadai."
                ),
                deepen_round=next_round,
            )
        )

        actions.append(
            ChatSuggestedAction(
                id="open_radar",
                label="Cari Apotek / RS Terdekat",
                kind="navigate",
                tone="secondary",
                href="/app/radar",
            )
        )

        actions.append(
            ChatSuggestedAction(
                id="open_soap",
                label="Buat Ringkasan Dokter (SOAP)",
                kind="navigate",
                tone="secondary",
                href="/app/catatan",
            )
        )

        return actions[:4]

    @staticmethod
    def _match_screening_action(msg_lower: str) -> ChatSuggestedAction | None:
        keyword_routes = [
            (("mual", "muntah", "pahit", "maag", "lambung", "ulu hati", "kembung"), "dyspepsia", "Skrining Pencernaan"),
            (("dbd", "dengue", "bintik merah", "demam tinggi", "mimisan"), "dengue", "Skrining DBD"),
            (("diare", "mencret", "bab cair"), "diarrhea", "Skrining Diare"),
            (("batuk darah", "keringat malam", "tbc", "tb"), "tbc", "Skrining TBC"),
            (("pilek", "batuk", "flu", "hidung tersumbat", "tenggorokan"), "common_cold", "Skrining Batuk Pilek"),
            (("pusing", "sakit kepala", "migren", "migrain"), "tension_headache", "Skrining Sakit Kepala"),
            (("gatal", "ruam", "bentol", "alergi"), "skin_allergy", "Skrining Alergi Kulit"),
            (("malaria", "menggigil"), "malaria", "Skrining Malaria"),
            (("sering haus", "sering kencing", "diabetes", "gula darah"), "diabetes", "Skrining Diabetes"),
            (("tensi", "darah tinggi", "hipertensi", "tengkuk"), "hypertension", "Skrining Hipertensi"),
            (("anyang-anyangan", "nyeri kencing", "kencing perih", "isk"), "uti", "Skrining ISK"),
            (("mengi", "asma", "napas berbunyi"), "asthma", "Skrining Asma"),
            (("tifus", "tipes", "tifoid", "demam sore", "lidah kotor"), "typhoid", "Skrining Tifoid"),
            (("anemia", "kurang darah", "pucat", "kunang-kunang"), "anemia", "Skrining Anemia"),
        ]
        for keywords, module_id, label in keyword_routes:
            if any(kw in msg_lower for kw in keywords):
                return ChatSuggestedAction(
                    id=f"screening_{module_id}",
                    label=label,
                    kind="navigate",
                    tone="primary",
                    href=f"/app/skrining?module={module_id}",
                )
        return None

    @staticmethod
    def _build_safe_fallback_reply(inp: ClinicalChatInput, triage_res, limitation: str) -> str:
        """Panduan triase aman dan tetap actionable saat provider AI sedang tidak tersedia."""
        urgency_label = {
            TriageUrgency.GREEN: "Pemantauan mandiri dengan perhatian",
            TriageUrgency.YELLOW: "Evaluasi dokter dalam 24 jam bila keluhan menetap/memburuk",
            TriageUrgency.UNKNOWN: "Pemantauan awal (lengkapi pertanyaan singkat di bawah agar analisis lebih tepat)",
            TriageUrgency.RED: "Darurat; segera hubungi 119 atau menuju IGD",
        }.get(triage_res.urgency, "Pemantauan awal")

        screening_line = ""
        if inp.screening_context is not None:
            if inp.screening_context.context_type in ("early_detection", "scanner"):
                screening_line = (
                    f"**Konteks Hasil Deteksi Dini:** {inp.screening_context.module_title}\n"
                )
            else:
                screening_line = (
                    f"**Konteks Skrining Aktif:** {inp.screening_context.module_title} "
                    f"(Risiko: {inp.screening_context.risk_level})\n"
                )

        return (
            f"Terima kasih sudah menceritakan keluhan Anda. {limitation}\n\n"
            f"{screening_line}"
            f"**Keluhan yang dicatat:** {inp.message.strip()}\n"
            f"**Status triase awal:** {urgency_label}\n\n"
            "**Langkah aman sementara di rumah:**\n"
            "- Istirahat cukup dan jaga asupan cairan (air putih atau oralit bila mual/diare).\n"
            "- Catat perkembangan gejala (suhu tubuh, frekuensi, dan pemicu) untuk ditunjukkan ke dokter.\n"
            "- Hindari mengonsumsi antibiotik atau obat keras tanpa resep dokter.\n\n"
            "**Segera ke IGD / hubungi 119 bila muncul:** sesak napas berat, nyeri dada, "
            "penurunan kesadaran, kejang, muntah terus-menerus, atau perdarahan hebat.\n\n"
            "*Panduan ini bersifat indikatif, bukan diagnosis medis, dan tidak menggantikan pemeriksaan dokter.*"
        )
