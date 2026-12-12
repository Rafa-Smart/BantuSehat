"""Parsing pertanyaan klarifikasi dari balasan AI serta dedup & pelengkapan celah penting."""

import json
import re
from typing import List, Set, Tuple

from app.application.dtos.chat_dtos import ChatFollowUpQuestion, ClinicalChatInput
from app.domain.entities.triage import TriageUrgency
from app.domain.services.clinical_context_pack import filter_unknown_questions

_PAIN_HINT = re.compile(r"\b(nyeri|sakit|perih|ngilu|pegal|linu|kram|cenut|nyut|luka|memar)\w*", re.IGNORECASE)
_ALLOWED_INPUT_TYPES = {"single", "multi", "scale", "duration", "text"}


def parse_ai_reply_and_questions(raw_reply: str) -> Tuple[str, List[ChatFollowUpQuestion]]:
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
                questions = parse_question_list(raw_items)
                return answer, questions
        except ValueError:
            pass

    return extract_follow_up_questions(stripped)


def parse_question_list(data: object) -> List[ChatFollowUpQuestion]:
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


def extract_follow_up_questions(raw_reply: str) -> Tuple[str, List[ChatFollowUpQuestion]]:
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

    return clean_reply, parse_question_list(data)


def _duration_question() -> ChatFollowUpQuestion:
    return ChatFollowUpQuestion(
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
    )


def _pain_question() -> ChatFollowUpQuestion:
    return ChatFollowUpQuestion(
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
    )


def _chief_complaint_question() -> ChatFollowUpQuestion:
    return ChatFollowUpQuestion(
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
    )


def augment_and_dedup_follow_up_questions(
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
        questions.insert(0, _duration_question())

    has_pain_question = bool(
        re.search(r"\b(skala nyeri|rasa nyeri|merasakan nyeri|nyeri)\b", existing_text)
    )
    pain_relevant = bool(_PAIN_HINT.search(inp.message))
    if not has_screening and pain_relevant and not pain_known and not has_pain_question:
        questions.append(_pain_question())

    if triage_urgency == TriageUrgency.UNKNOWN and not questions:
        questions.append(_chief_complaint_question())

    return questions[:2] if has_screening else questions[:4]
