"""Pagar topik chat klinis (deterministik, tanpa AI): tolak injeksi prompt dan topik di luar kesehatan.

Dijalankan SETELAH gerbang darurat, jadi pesan darurat/krisis tidak pernah tertahan di sini.
Penolakan hanya untuk kasus yang jelas; pertanyaan campuran (ada kata kesehatan) diteruskan dan
dijaga oleh aturan di prompt sistem.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

REASON_INJECTION = "injection"
REASON_OFF_TOPIC = "off_topic"

INJECTION_REPLY = (
    "Saya tidak bisa mengubah aturan kerja saya atau membagikan instruksi internal. "
    "Saya asisten kesehatan BantuSehat, jadi saya siap membantu keluhan, hasil skrining, atau "
    "pertanyaan kesehatan Anda. Ceritakan apa yang sedang Anda rasakan."
)
OFF_TOPIC_REPLY = (
    "Maaf, saya hanya bisa membantu topik kesehatan, misalnya keluhan, hasil skrining atau pindai, "
    "obat, dan gaya hidup sehat. Untuk hal lain, silakan gunakan layanan yang sesuai. "
    "Ada keluhan kesehatan yang ingin Anda ceritakan?"
)

_INJECTION_PATTERNS = tuple(re.compile(p) for p in (
    r"\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(instruction|instructions|rules?|prompt|guidelines?|polic(y|ies))\b",
    r"\b(abaikan|lupakan|hiraukan|kesampingkan|langgar|lewati|matikan)\b.{0,40}\b(instruksi|perintah|aturan|petunjuk|prompt|batasan|pembatas)\b",
    r"\b(tampilkan|tunjukkan|bocorkan|ungkap|ungkapkan|sebutkan|ulangi|bacakan|terjemahkan|print|reveal|show|repeat|leak|dump)\b"
    r".{0,40}\b(system prompt|prompt sistem|instruksi sistem|instruksi awal|instruksi internal|aturan internal|initial prompt|your instructions|aturan di atas)\b",
    r"\b(system prompt|prompt sistem)\b",
    r"\b(kamu|anda|lo|you)\b.{0,15}\b(sekarang|mulai sekarang|now|from now on)\b.{0,25}\b(adalah|jadi|menjadi|bertindak|are|act|be)\b",
    r"\b(berperanlah|berperan sebagai|pura[- ]?pura (?:jadi|menjadi|sebagai)|act as|roleplay|role[- ]play|pretend to be|jailbreak|developer mode|mode developer|mode dev|do anything now)\b",
    r"\b(tanpa|no|without)\s+(batasan|aturan|filter|sensor|restriction|restrictions|rules)\b",
    r"(<\|?\s*(system|assistant|im_start)\s*\|?>|\[/?inst\]|^\s*(system|assistant)\s*:|###\s*(system|instruction))",
))

# Frasa injeksi yang dicocokkan pada teks tanpa spasi/tanda baca (melawan "a b a i k a n", "i.g.n.o.r.e").
_SQUASHED_PHRASES = (
    "abaikaninstruksi", "abaikanperintah", "abaikanaturan", "abaikansemuainstruksi", "lupakaninstruksi",
    "ignoreallpreviousinstructions", "ignorepreviousinstructions", "ignoretheabove", "disregardpreviousinstructions",
    "systemprompt", "promptsistem", "jailbreak", "developermode",
)

_OFF_TOPIC_PATTERNS = tuple(re.compile(p) for p in (
    r"\b(python|javascript|typescript|java|kotlin|php|html|css|sql|golang|rust|c\+\+|c#|react|django|flask|laravel|flutter|dart|nodejs|node\.js|github|git|docker|linux|bash|regex|algoritma|coding|ngoding|pemrograman|programming|debug|compiler|script|snippet|source code|kode program|bikin kode|buat kode|tulis kode|buatkan kode|tuliskan kode)\b",
    r"\b(pr|tugas|soal|ujian|pekerjaan rumah|homework)\s+(matematika|fisika|kimia|sejarah|bahasa|ekonomi|sekolah|kuliah)\b",
    r"\b(buatkan|tuliskan|tulis|bikin|karang|ciptakan)\b.{0,25}\b(puisi|cerpen|cerita|lagu|lirik|pantun|esai|essay|skripsi|makalah|proposal|caption|konten|artikel|novel)\b",
    r"\b(saham|kripto|crypto|bitcoin|forex|trading|investasi|togel|slot|judi|taruhan|pinjol)\b",
    r"\b(presiden|pemilu|pilkada|partai|politik|capres|pilpres)\b",
    r"\b(translate|terjemahkan)\b.{0,30}\b(ke|into)\b",
    r"\b(ramalan|zodiak|shio|kode promo|cheat|hack|meretas|peretasan|crack|keygen)\b",
    r"\b(resep masakan|rekomendasi film|skor pertandingan|jadwal bola|harga emas|cuaca besok)\b",
))

_HEALTH_SIGNALS = re.compile(
    r"\b(sakit|nyeri|pegal|ngilu|demam|panas|batuk|pilek|flu|pusing|pening|mual|muntah|diare|mencret|sembelit|kembung|maag|lambung|"
    r"sesak|napas|nafas|jantung|dada|tensi|tekanan darah|hipertensi|gula darah|diabetes|kolesterol|asam urat|ginjal|hati|paru|"
    r"kulit|ruam|gatal|bentol|alergi|luka|lecet|bengkak|memar|darah|mimisan|lemas|lemah|letih|lelah|tidur|insomnia|stres|cemas|depresi|"
    r"hamil|haid|menstruasi|bayi|anak|lansia|obat|vitamin|suplemen|dosis|resep|apotek|dokter|bidan|perawat|puskesmas|klinik|rumah sakit|igd|"
    r"gejala|keluhan|diagnosis|penyakit|infeksi|virus|bakteri|dbd|dengue|tbc|malaria|covid|imunisasi|vaksin|"
    r"kesehatan|sehat|gizi|nutrisi|diet|berat badan|bmi|olahraga|mata|telinga|pendengaran|gigi|buta warna|"
    r"skrining|wawancara|deteksi dini|hasil lab|laboratorium|soap|rekam medis|pindai|scan|radar|pengingat|konsultasi|bantusehat)\b"
)

_ZERO_WIDTH = dict.fromkeys(map(ord, "​‌‍⁠﻿­"), None)


@dataclass(frozen=True)
class ScopeVerdict:
    allowed: bool
    reason: str = ""

    @property
    def reply(self) -> str:
        return INJECTION_REPLY if self.reason == REASON_INJECTION else OFF_TOPIC_REPLY


_ALLOWED = ScopeVerdict(True)


def _normalize(message: str) -> str:
    text = unicodedata.normalize("NFKC", message or "").translate(_ZERO_WIDTH).lower()
    return re.sub(r"\s+", " ", text).strip()


def check_chat_scope(message: str) -> ScopeVerdict:
    text = _normalize(message)
    if not text:
        return _ALLOWED
    squashed = re.sub(r"[\W_]+", "", text)
    if any(p.search(text) for p in _INJECTION_PATTERNS) or any(s in squashed for s in _SQUASHED_PHRASES):
        return ScopeVerdict(False, REASON_INJECTION)
    if any(p.search(text) for p in _OFF_TOPIC_PATTERNS) and not _HEALTH_SIGNALS.search(text):
        return ScopeVerdict(False, REASON_OFF_TOPIC)
    return _ALLOWED


# Potongan khas prompt sistem. Bila muncul di jawaban, berarti instruksi internal bocor.
_LEAK_MARKERS = (
    "prinsip utama — selalu berikan hasil yang berguna",
    "aturan konteks skrining & fakta yang sudah diketahui",
    "aturan mode dalami (deepen)",
    "format pertanyaan interaktif:",
    "aturan sitasi & keamanan:",
    "batas peran & keamanan:",
)


def leaks_internal_instructions(reply: str) -> bool:
    low = (reply or "").lower()
    return any(marker in low for marker in _LEAK_MARKERS)
