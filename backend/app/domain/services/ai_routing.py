"""Peta kemampuan AI ke penyedia, dan kebijakan galat untuk rotasi kunci. Murni, tanpa I/O.

Aturan yang dijaga di sini:
- fitur yang hanya bisa dikerjakan satu penyedia (embedding 768 dimensi = Gemini) TIDAK
  pernah dialihkan ke penyedia lain, apa pun isi konfigurasi urutan;
- galat yang bukan salah kunci (400/404/422) tidak menghukum kunci.
"""
from __future__ import annotations

from dataclasses import dataclass
from enum import Enum

GEMINI, GROQ, OPENCODE = "gemini", "groq", "opencode"
PROVIDERS = (GEMINI, GROQ, OPENCODE)

CHAT, VISION, EMBEDDING = "chat", "vision", "embedding"

# Penyedia yang SECARA TEKNIS mampu per kemampuan. Embedding terikat ke gemini-embedding-001
# (768 dimensi) karena indeks pgvector di Supabase dibangun dari model itu.
CAPABLE: dict[str, tuple[str, ...]] = {
    CHAT: (GROQ, OPENCODE, GEMINI),
    VISION: (GROQ, GEMINI),
    EMBEDDING: (GEMINI,),
}
# Urutan bawaan: Gemini terakhir untuk chat agar kuotanya tersisa bagi embedding (tanpa cadangan).
DEFAULT_ORDER: dict[str, tuple[str, ...]] = dict(CAPABLE)


def provider_order(capability: str, configured: str = "") -> tuple[str, ...]:
    """Urutan penyedia untuk satu kemampuan. ``configured`` (``groq,opencode,gemini``) hanya
    menyusun ulang penyedia yang mampu; nama asing atau yang tak mampu diabaikan."""
    capable = CAPABLE[capability]
    wanted = [p.strip().lower() for p in (configured or "").split(",") if p.strip()]
    ordered = [p for p in dict.fromkeys(wanted) if p in capable]
    return tuple(ordered + [p for p in DEFAULT_ORDER[capability] if p not in ordered])


class Verdict(str, Enum):
    OK = "ok"
    RATE_LIMITED = "rate_limited"   # kunci terkena batas: dinginkan, pakai kunci lain
    TRANSIENT = "transient"         # penyedia sedang bermasalah: coba kunci lain sebentar
    INVALID = "invalid"             # kunci ditolak: nonaktifkan sampai diuji ulang
    CLIENT_ERROR = "client_error"   # permintaan/model salah: bukan salah kunci


@dataclass(frozen=True)
class Outcome:
    verdict: Verdict
    cooldown_seconds: float = 0.0
    status_code: int | None = None

    @property
    def rotate(self) -> bool:
        """Perlu mencoba kunci lain?"""
        return self.verdict in (Verdict.RATE_LIMITED, Verdict.TRANSIENT, Verdict.INVALID)


OK = Outcome(Verdict.OK)

BASE_COOLDOWN = 60.0
MAX_COOLDOWN = 900.0
TRANSIENT_COOLDOWN = 30.0
DAILY_QUOTA_COOLDOWN = 3 * 3600.0  # kuota harian: coba lagi tiap beberapa jam, bukan tiap menit

_BAD_KEY_MARKERS = ("api_key_invalid", "api key not valid", "invalid api key", "invalid_api_key")
_DAILY_MARKERS = ("perday", "per day", "daily", "requests_per_day", "tokens_per_day")


def _mentions(body: str, markers: tuple[str, ...]) -> bool:
    low = (body or "").lower()
    return any(m in low for m in markers)


def classify_http(status: int, retry_after: float | None = None, body: str = "",
                  failures: int = 0) -> Outcome:
    """Terjemahkan balasan HTTP penyedia menjadi tindakan untuk kuncinya.

    ``failures`` = jumlah kegagalan beruntun sebelumnya (menaikkan cooldown 429 secara eksponensial).
    """
    if status < 400:
        return OK
    if status == 429:
        if _mentions(body, _DAILY_MARKERS):
            return Outcome(Verdict.RATE_LIMITED, DAILY_QUOTA_COOLDOWN, status)
        wait = retry_after if retry_after and retry_after > 0 else BASE_COOLDOWN * (2 ** min(failures, 4))
        return Outcome(Verdict.RATE_LIMITED, min(max(wait, 1.0), MAX_COOLDOWN), status)
    if status in (401, 403):
        return Outcome(Verdict.INVALID, 0.0, status)
    if status == 400 and _mentions(body, _BAD_KEY_MARKERS):
        return Outcome(Verdict.INVALID, 0.0, status)  # Gemini membalas 400 untuk kunci tak valid
    if status in (500, 502, 503, 504):
        return Outcome(Verdict.TRANSIENT, TRANSIENT_COOLDOWN, status)
    return Outcome(Verdict.CLIENT_ERROR, 0.0, status)
