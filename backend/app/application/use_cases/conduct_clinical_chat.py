import json
import logging
import re
import asyncio
from typing import List, Tuple
from app.application.dtos.chat_dtos import (
    ChatFollowUpQuestion,
    ChatSuggestedAction,
    ClinicalChatInput,
    ClinicalChatOutput,
)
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

        effective_duration, effective_pain = self._resolve_effective_parameters(inp)

        # Load prior turns first so multi-turn follow-ups (e.g. "Dalami Gejala Lagi")
        # retain the patient's original complaint for both triage and RAG retrieval.
        history = []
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

        combined_complaint = self._build_triage_complaint(inp, history)

        # 1. PRE-LLM EMERGENCY GATE (Pencegahan Risiko Kematian Pasien)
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
            )

        # 2. RETRIEVAL PENGETAHUAN KLINIS (RAG KMK 1186/2022)
        rag_query = self._build_rag_query(inp, history)
        retrieval_unavailable = False
        try:
            query_vec = await asyncio.to_thread(self._gemini_service.generate_embedding, rag_query)
            matched_chunks = await self._knowledge_repo.match_guidelines(
                query_embedding=query_vec,
                match_threshold=0.65,
                match_count=4
            )
        except Exception as exc:
            logger.warning("Rujukan klinis gagal dimuat (%s).", type(exc).__name__)
            matched_chunks = []
            retrieval_unavailable = True

        # 3. GENERASI RESPON KLINIS DENGAN GROUNDING GEMINI / ACTIVE INTERVIEWER.
        # Meski rujukan RAG belum cocok (mis. keluhan masih terlalu umum atau user klik
        # "Dalami Gejala Lagi"), tetap panggil AI untuk menggali data via pertanyaan klik.
        screening_payload = self._serialize_screening_context(inp)
        try:
            ai_kwargs = {
                "user_message": inp.message,
                "context_chunks": matched_chunks,
                "history": history,
            }
            if screening_payload is not None:
                ai_kwargs["screening_context"] = screening_payload
            ai_reply = await asyncio.to_thread(
                self._gemini_service.generate_clinical_response,
                **ai_kwargs,
            )
            # The model is never allowed to invent clickable source URLs.
            allowed_urls = {citation.source_url for citation in matched_chunks}
            ai_reply = re.sub(
                r"\[([^\]]+)\]\((https?://[^)]+)\)",
                lambda match: match.group(1) if match.group(2) not in allowed_urls else match.group(1),
                ai_reply,
            )
            ai_reply = re.sub(r"https?://\S+", "", ai_reply).strip()

            if matched_chunks:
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
            else:
                # Mode klarifikasi aktif tanpa chunk RAG: hapus marker [R#] liar jika ada.
                ai_reply = re.sub(r"\[R\d+\]", "", ai_reply).strip()
                if not ai_reply:
                    limitation = (
                        "Rujukan klinis belum dapat dimuat saat ini."
                        if retrieval_unavailable
                        else "Saya membutuhkan sedikit informasi tambahan agar dapat membantu menganalisis keluhan Anda."
                    )
                    ai_reply = self._build_safe_fallback_reply(inp.message, triage_res, limitation)
        except Exception as exc:
            logger.info("Jawaban berbasis sumber tidak tersedia (%s).", type(exc).__name__)
            limitation = (
                "Rujukan klinis yang telah disetujui belum tersedia untuk keluhan ini."
                if not matched_chunks and not retrieval_unavailable
                else "Layanan AI sedang tidak tersedia."
            )
            ai_reply = self._build_safe_fallback_reply(
                inp.message,
                triage_res,
                limitation,
            )
            matched_chunks = []

        ai_reply, extracted_questions = self._extract_follow_up_questions(ai_reply)
        follow_up_questions = self._augment_follow_up_questions(
            inp,
            extracted_questions,
            effective_duration=effective_duration,
            effective_pain=effective_pain,
            triage_urgency=triage_res.urgency,
        )
        suggested_actions = self._build_suggested_actions(inp)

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
            suggested_actions=suggested_actions,
            follow_up_questions=follow_up_questions,
        )

    @staticmethod
    def _extract_follow_up_questions(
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

        parsed_questions: List[ChatFollowUpQuestion] = []
        try:
            data = json.loads(raw_json)
        except ValueError:
            return clean_reply, []

        if not isinstance(data, list):
            return clean_reply, []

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
            parsed_questions.append(
                ChatFollowUpQuestion(
                    id=q_id[:48],
                    question=q_text[:240],
                    options=options,
                    allow_custom=allow_custom,
                )
            )
            if len(parsed_questions) >= 4:
                break

        return clean_reply, parsed_questions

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
        # Ignore generic deepen-prompt boilerplate when looking for real symptom context
        meaningful = [
            t for t in patient_turns
            if not t.lower().startswith("saya ingin mendalami penyebab keluhan ini")
        ]
        selected = meaningful[-3:] if meaningful else patient_turns[-2:]
        return " | ".join(selected)

    @staticmethod
    def _build_triage_complaint(inp: ClinicalChatInput, history: List[dict] | None = None) -> str:
        history_summary = ConductClinicalChatUseCase._extract_patient_history_summary(history)
        if not history_summary:
            return inp.message
        return f"{history_summary} | {inp.message}"[:4000]

    @staticmethod
    def _build_rag_query(inp: ClinicalChatInput, history: List[dict] | None = None) -> str:
        ctx = inp.screening_context
        history_summary = ConductClinicalChatUseCase._extract_patient_history_summary(history)
        parts: List[str] = []
        if ctx is not None:
            parts.append(ctx.module_title)
            if ctx.risk_level:
                parts.append(f"Risiko {ctx.risk_level}")
            if ctx.summary_highlight:
                parts.append(ctx.summary_highlight)
        if history_summary:
            parts.append(history_summary)
        parts.append(inp.message)
        return ". ".join(part.strip() for part in parts if part and part.strip())[:4000]

    @staticmethod
    def _serialize_screening_context(inp: ClinicalChatInput) -> dict | None:
        ctx = inp.screening_context
        if ctx is None:
            return None
        return {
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

    @staticmethod
    def _screening_has_fact(inp: ClinicalChatInput, pattern: str) -> bool:
        ctx = inp.screening_context
        if ctx is None:
            return False
        combined = " ".join(
            f"{fact.question_id} {fact.label or ''} {fact.answer_summary}".lower()
            for fact in ctx.answered_facts
        )
        return bool(re.search(pattern, combined))

    @staticmethod
    def _augment_follow_up_questions(
        inp: ClinicalChatInput,
        extracted: List[ChatFollowUpQuestion],
        effective_duration: int | None = None,
        effective_pain: int | None = None,
        triage_urgency: TriageUrgency | None = None,
    ) -> List[ChatFollowUpQuestion]:
        """Menambahkan pertanyaan klik-opsi bila data triase/skrining belum lengkap."""
        questions = list(extracted)
        existing_text = " ".join(q.question.lower() for q in questions)
        has_screening = inp.screening_context is not None
        duration_known = effective_duration is not None or ConductClinicalChatUseCase._screening_has_fact(
            inp, r"\b(durasi|duration|lama|sejak|hari|minggu|onset)\b"
        )
        pain_known = effective_pain is not None or ConductClinicalChatUseCase._screening_has_fact(
            inp, r"\b(nyeri|pain|sakit)\b"
        )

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
                )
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
                )
            )

        return questions[:2] if has_screening else questions[:4]

    @staticmethod
    def _build_suggested_actions(inp: ClinicalChatInput) -> List[ChatSuggestedAction]:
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
        ]
        for keywords, module_id, label in keyword_routes:
            if any(kw in msg_lower for kw in keywords):
                return ChatSuggestedAction(
                    id=f"screening_{module_id}",
                    label=label,
                    kind="navigate",
                    tone="primary" if len(keywords) > 0 else "secondary",
                    href=f"/app/skrining?module={module_id}",
                )
        return None

    @staticmethod
    def _build_safe_fallback_reply(message: str, triage_res, limitation: str) -> str:
        """Panduan triase aman saat rujukan atau provider generatif tidak tersedia."""
        urgency_label = {
            TriageUrgency.GREEN: "pemantauan mandiri dengan perhatian",
            TriageUrgency.YELLOW: "evaluasi dokter dalam 24 jam",
            TriageUrgency.UNKNOWN: "belum dapat ditentukan (butuh info singkat tambahan)",
            TriageUrgency.RED: "darurat; hubungi 119 atau menuju IGD sekarang",
        }.get(triage_res.urgency, "belum dapat ditentukan")
        return (
            f"Terima kasih sudah menceritakan keluhan Anda. {limitation}\n\n"
            f"Keluhan yang dicatat: {message.strip()}\n"
            f"Status triase awal: {urgency_label}.\n\n"
            "Jika muncul sesak napas berat, nyeri dada, penurunan kesadaran, "
            "kejang, atau perdarahan hebat, segera hubungi 119 atau menuju IGD.\n\n"
            "Panduan ini bukan diagnosis dan tidak menggantikan pemeriksaan dokter."
        )
