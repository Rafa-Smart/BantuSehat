"""Pure domain detector for self-harm and suicide crisis expressions in Indonesian/English."""

from dataclasses import dataclass
import re
from typing import Optional

_CRISIS_PATTERNS = (
    re.compile(r"\b(mau|ingin|niat|pengen|rencana)\s+(bunuh\s*diri|bundir|mengakhiri\s+hidup|mati\s+aja)\b", re.IGNORECASE),
    re.compile(r"\b(bunuh\s*diri|bundir|akhiri\s+hidup|mengakhiri\s+hidup|lebih\s+baik\s+mati)\b", re.IGNORECASE),
    re.compile(r"\b(menyakiti\s+diri|lukai\s+diri|melukai\s+diri|sayat\s+tangan|gantung\s+diri)\b", re.IGNORECASE),
    re.compile(r"\b(kill\s+myself|end\s+my\s+life|want\s+to\s+die|commit\s+suicide)\b", re.IGNORECASE),
)

_CRISIS_GUIDANCE = (
    "Anda tidak sendirian dan bantuan tersedia sekarang juga. "
    "Segera hubungi layanan darurat 119 (tekan 8 untuk layanan konseling kesehatan jiwa Kemenkes), "
    "datangi IGD/Puskesmas terdekat, atau hubungi orang terdekat yang Anda percaya."
)


@dataclass(frozen=True)
class CrisisDetectionResult:
    """Result of deterministic pre-LLM self-harm crisis screening."""

    detected: bool
    matched_category: Optional[str] = None
    guidance_message: str = ""


def detect_self_harm_crisis(message: str) -> CrisisDetectionResult:
    """Return CrisisDetectionResult if message expresses self-harm or suicidal ideation."""
    if not isinstance(message, str) or not message.strip():
        return CrisisDetectionResult(detected=False)

    normalized = " ".join(message.strip().split())
    for pattern in _CRISIS_PATTERNS:
        if pattern.search(normalized):
            return CrisisDetectionResult(
                detected=True,
                matched_category="self_harm_crisis",
                guidance_message=_CRISIS_GUIDANCE,
            )
    return CrisisDetectionResult(detected=False)
