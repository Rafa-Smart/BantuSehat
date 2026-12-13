"""Clinical Context Pack: fakta yang SUDAH diketahui sistem tentang pasien.

Dipakai agar AI tidak menanyakan ulang data yang sudah dijawab lewat skrining,
parameter klinis, jawaban klarifikasi sebelumnya, maupun riwayat chat.
Murni (tanpa I/O) sehingga mudah diuji.
"""
import re
from typing import Iterable, List, Sequence, Set

# Kunci kanonik -> pola teks (huruf kecil) yang menandakan topik tersebut sudah diketahui.
FACT_PATTERNS = {
    "duration": r"\b(durasi|duration|lama|sejak|berapa hari|hari|minggu|onset)\b",
    "pain": r"\b(nyeri|pain|skala nyeri|sakit)\b",
    "fever": r"\b(demam|panas|suhu|fever|menggigil)\b",
    "medication": r"\b(obat|minum obat|konsumsi obat|medication|paracetamol)\b",
    "allergy": r"\b(alergi|allergy)\b",
    "pregnancy": r"\b(hamil|menyusui|pregnan)\b",
    "comorbidity": r"\b(penyakit penyerta|komorbid|riwayat penyakit|diabetes|hipertensi|asma)\b",
    "vomiting": r"\b(muntah|mual)\b",
    "breathing": r"\b(sesak|napas|nafas)\b",
    "cough": r"\b(batuk)\b",
    "diarrhea": r"\b(diare|mencret|bab cair)\b",
    "appetite": r"\b(nafsu makan|makan)\b",
    "travel": r"\b(bepergian|perjalanan|daerah endemis)\b",
}

# Pertanyaan generik yang terdeteksi lewat teks pertanyaan -> kunci kanonik.
QUESTION_KEY_PATTERNS = {
    "duration": r"\b(berapa lama|durasi|sejak kapan|sudah berapa hari)\b",
    "pain": r"\b(skala nyeri|seberapa nyeri|rasa nyeri|nyeri)\b",
    "fever": r"\b(demam|suhu tubuh)\b",
    "medication": r"\b(obat)\b",
    "allergy": r"\b(alergi)\b",
    "pregnancy": r"\b(hamil|menyusui)\b",
    "comorbidity": r"\b(penyakit penyerta|riwayat penyakit|komorbid)\b",
    "vomiting": r"\b(muntah|mual)\b",
    "breathing": r"\b(sesak)\b",
    "cough": r"\b(batuk)\b",
    "diarrhea": r"\b(diare|bab cair)\b",
}


def detect_fact_keys(texts: Iterable[str]) -> Set[str]:
    """Kunci kanonik yang tercakup oleh kumpulan teks fakta."""
    combined = " ".join(t.lower() for t in texts if t)
    return {key for key, pattern in FACT_PATTERNS.items() if re.search(pattern, combined)}


def question_key(question_id: str, question_text: str) -> str | None:
    """Petakan sebuah pertanyaan ke kunci kanonik (None bila tidak dikenali)."""
    direct = (question_id or "").lower()
    if direct in FACT_PATTERNS:
        return direct
    alias = {"duration_days": "duration", "pain_scale": "pain"}.get(direct)
    if alias:
        return alias
    lowered = (question_text or "").lower()
    for key, pattern in QUESTION_KEY_PATTERNS.items():
        if re.search(pattern, lowered):
            return key
    return None


def _tokens(text: str) -> Set[str]:
    return {t for t in re.findall(r"[a-zA-Z0-9]{3,}", text.lower())}


def text_similarity(a: str, b: str) -> float:
    """Jaccard similarity token (0..1), dipakai untuk memastikan 'Dalami' tidak mengulang."""
    ta, tb = _tokens(a), _tokens(b)
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / len(ta | tb)


def filter_unknown_questions(
    questions: Sequence,
    known_keys: Set[str],
    asked_keys: Set[str],
    known_texts: Sequence[str] = (),
) -> List:
    """Buang pertanyaan yang jawabannya sudah diketahui / pernah ditanyakan.

    ``questions`` berisi objek dengan atribut ``id`` dan ``question``.
    Juga membuang duplikat dalam daftar yang sama dan pertanyaan yang hampir identik
    (similarity tinggi) dengan teks yang sudah ada (mis. pertanyaan skrining).
    """
    kept: List = []
    seen: Set[str] = set()
    for q in questions:
        key = question_key(getattr(q, "id", ""), getattr(q, "question", ""))
        if key is not None and (key in known_keys or key in asked_keys or key in seen):
            continue
        if any(text_similarity(q.question, t) >= 0.7 for t in known_texts):
            continue
        if key is not None:
            seen.add(key)
        kept.append(q)
    return kept


SOURCE_PROFILE = "profil Anda"
SOURCE_INTERVIEW = "wawancara/skrining"
SOURCE_ANSWER = "jawaban Anda sebelumnya"
SOURCE_CHAT = "percakapan"


def attribute_known_sources(
    profile_keys: Iterable[str],
    interview_texts: Iterable[str],
    answer_texts: Iterable[str],
    chat_texts: Iterable[str],
) -> dict:
    """Peta kunci fakta -> sumber pertama yang sudah memberi tahu (profil > wawancara > jawaban > chat)."""
    sources: dict = {}
    for key in profile_keys:
        sources.setdefault(key, SOURCE_PROFILE)
    for label, texts in (
        (SOURCE_INTERVIEW, interview_texts),
        (SOURCE_ANSWER, answer_texts),
        (SOURCE_CHAT, chat_texts),
    ):
        for key in detect_fact_keys(texts):
            sources.setdefault(key, label)
    return sources


def drop_known_questions(
    questions: Sequence,
    known_sources: dict,
    asked_keys: Set[str],
) -> tuple:
    """Pisahkan pertanyaan yang sudah terjawab; kembalikan (dipakai, [(pertanyaan, sumber)])."""
    kept: List = []
    dropped: List[tuple] = []
    for q in questions:
        key = question_key(getattr(q, "id", ""), getattr(q, "question", ""))
        if key is not None and key in known_sources:
            dropped.append((q.question, known_sources[key]))
        elif key is not None and key in asked_keys:
            dropped.append((q.question, SOURCE_ANSWER))
        else:
            kept.append(q)
    return kept, dropped
