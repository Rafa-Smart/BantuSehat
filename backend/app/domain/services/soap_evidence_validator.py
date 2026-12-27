"""Pure domain validator for SOAP clinical evidence and de-identified patient profile."""

from datetime import date, datetime, timedelta, timezone
import math
from typing import Any, Dict, Iterable, List, Optional, Tuple

from app.domain.entities.soap_evidence import EvidenceItem, EvidenceQuality, SourceType

_PLACEHOLDER_STRINGS = frozenset({"", "-", "n/a", "na", "none", "null", "belum tercatat", "tidak ada data"})
DEFAULT_MAX_MEASUREMENT_AGE_DAYS = 30


def _is_meaningful_str(value: Any) -> bool:
    if not isinstance(value, str):
        return False
    return value.strip().lower() not in _PLACEHOLDER_STRINGS


def _is_finite_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def _parse_iso_datetime(value: str) -> Optional[datetime]:
    if not isinstance(value, str) or not value.strip():
        return None
    normalized = value.strip()
    if normalized.endswith("Z"):
        normalized = f"{normalized[:-1]}+00:00"
    try:
        parsed = datetime.fromisoformat(normalized)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def is_fresh_measurement(
    captured_at_iso: str,
    now: Optional[datetime] = None,
    max_age_days: int = DEFAULT_MAX_MEASUREMENT_AGE_DAYS,
) -> bool:
    """Return True if captured_at is a valid timestamp within max_age_days from now."""
    parsed = _parse_iso_datetime(captured_at_iso)
    if parsed is None:
        return False
    reference = now.astimezone(timezone.utc) if now else datetime.now(timezone.utc)
    return (reference - parsed) <= timedelta(days=max_age_days)


def sanitize_string_list(values: Optional[Iterable[Any]]) -> List[str]:
    """Remove empty or placeholder strings from profile/clinical tag lists."""
    if not values:
        return []
    cleaned: List[str] = []
    seen = set()
    for item in values:
        if not _is_meaningful_str(item):
            continue
        text = str(item).strip()
        key = text.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(text)
    return cleaned


def _age_from_birth_date(birth_date: Any) -> Optional[int]:
    """Umur dari tanggal lahir profil (profil menyimpan tanggal lahir, bukan umur)."""
    try:
        born = date.fromisoformat(str(birth_date))
    except ValueError:
        return None
    today = date.today()
    return max(0, today.year - born.year - ((today.month, today.day) < (born.month, born.day)))


def build_deidentified_profile(raw_profile: Optional[Dict[str, Any]]) -> Tuple[Dict[str, Any], List[str]]:
    """Extract only clinically relevant, de-identified profile fields and report missing items.

    Never includes PII such as full name, NIK, address, or phone number.
    """
    raw = raw_profile or {}
    age = raw.get("age")
    if age is None:
        age = _age_from_birth_date(raw.get("birth_date"))
    valid_age = age if isinstance(age, int) and not isinstance(age, bool) and age >= 0 else None

    gender_raw = raw.get("gender")
    valid_gender = gender_raw if gender_raw in {"male", "female"} else None

    allergies = sanitize_string_list(raw.get("allergies"))
    chronic_conditions = sanitize_string_list(raw.get("chronic_conditions"))
    regular_medications = sanitize_string_list(raw.get("regular_medications"))

    warnings: List[str] = []
    if valid_age is None:
        warnings.append("Usia pasien belum tercatat di profil medis.")
    if valid_gender is None:
        warnings.append("Jenis kelamin pasien belum tercatat di profil medis.")
    if not allergies:
        warnings.append("Riwayat alergi belum diisi di profil medis (tidak diasumsikan tidak ada alergi).")
    if not chronic_conditions:
        warnings.append("Riwayat penyakit kronis belum diisi di profil medis.")
    if not regular_medications:
        warnings.append("Daftar obat rutin belum diisi di profil medis.")

    profile = {
        "age": valid_age,
        "gender": valid_gender,
        "allergies": allergies,
        "chronic_conditions": chronic_conditions,
        "regular_medications": regular_medications,
    }
    return profile, warnings


def _check_consultation_facts(facts: Dict[str, Any]) -> List[str]:
    missing: List[str] = []
    messages = facts.get("messages")
    if not isinstance(messages, list) or len(messages) == 0:
        missing.append("Transkrip percakapan konsultasi kosong.")
    else:
        has_patient = any(isinstance(m, dict) and m.get("sender") == "pasien" and _is_meaningful_str(m.get("content")) for m in messages)
        if not has_patient:
            missing.append("Pesan keluhan dari pasien tidak ditemukan dalam konsultasi.")
    if facts.get("truncated"):
        missing.append("Sebagian riwayat chat sangat panjang sehingga diringkas pada batas token.")
    return missing


def _check_screening_facts(facts: Dict[str, Any]) -> List[str]:
    missing: List[str] = []
    answers = facts.get("answers")
    if not isinstance(answers, dict) or len(answers) == 0:
        missing.append("Jawaban kuesioner skrining klinis tidak tersedia.")
    if not _is_meaningful_str(facts.get("summary")) and facts.get("score") is None:
        missing.append("Ringkasan atau skor hasil skrining belum lengkap.")
    return missing


def _check_measurement_facts(facts: Dict[str, Any]) -> List[str]:
    missing: List[str] = []
    if not _is_meaningful_str(facts.get("instrument")):
        missing.append("Nama instrumen deteksi dini tidak tercatat.")
    metrics = facts.get("metrics")
    if not isinstance(metrics, dict) or len(metrics) == 0:
        missing.append("Nilai hasil pengukuran deteksi dini kosong.")
    return missing


def _check_lab_facts(facts: Dict[str, Any]) -> List[str]:
    missing: List[str] = []
    if not _is_meaningful_str(facts.get("test_name")):
        missing.append("Nama parameter laboratorium tidak tercatat.")
    if not _is_finite_number(facts.get("value")):
        missing.append("Nilai numerik hasil laboratorium tidak tersedia.")
    if not _is_meaningful_str(facts.get("unit")):
        missing.append("Satuan hasil laboratorium tidak tersedia.")
    if not _is_meaningful_str(facts.get("ref_range")):
        missing.append("Rentang rujukan laboratorium tidak tersedia.")
    return missing


def _check_skin_facts(facts: Dict[str, Any]) -> List[str]:
    missing: List[str] = []
    if not _is_meaningful_str(facts.get("predicted_class")):
        missing.append("Klasifikasi visual lesi kulit tidak tersedia.")
    if not _is_finite_number(facts.get("confidence")):
        missing.append("Skor keyakinan model analisis kulit tidak tersedia.")
    if not _is_meaningful_str(facts.get("risk_level")):
        missing.append("Tingkat risiko lesi kulit tidak tersedia.")
    return missing


def _check_wound_facts(facts: Dict[str, Any]) -> List[str]:
    missing: List[str] = []
    if not _is_meaningful_str(facts.get("wound_type")):
        missing.append("Jenis luka tidak teridentifikasi.")
    if not _is_meaningful_str(facts.get("healing_phase")):
        missing.append("Fase penyembuhan luka tidak tersedia.")
    return missing


def _check_manual_note_facts(facts: Dict[str, Any]) -> List[str]:
    if not _is_meaningful_str(facts.get("note")):
        return ["Catatan tambahan pasien kosong."]
    return []


_SOURCE_VALIDATORS = {
    "consultation": _check_consultation_facts,
    "screening": _check_screening_facts,
    "measurement": _check_measurement_facts,
    "lab": _check_lab_facts,
    "skin": _check_skin_facts,
    "wound": _check_wound_facts,
    "manual_note": _check_manual_note_facts,
}


def validate_evidence_item(
    *,
    source_type: SourceType,
    source_id: str,
    owner_user_id: Optional[str],
    current_user_id: str,
    captured_at: Optional[str],
    title: str,
    facts: Dict[str, Any],
    explicitly_selected: bool = True,
    now: Optional[datetime] = None,
) -> EvidenceItem:
    """Validate ownership, timestamp, freshness, and required clinical fields for an evidence item.

    Raises PermissionError if the source record belongs to a different user.
    Raises ValueError if an unrequested measurement is older than 30 days.
    """
    if owner_user_id is not None and owner_user_id != current_user_id:
        raise PermissionError(
            f"Akses ditolak: sumber {source_type} ({source_id}) bukan milik pengguna saat ini."
        )

    missing: List[str] = []
    parsed_time = _parse_iso_datetime(captured_at or "")
    if parsed_time is None:
        missing.append("Waktu pengambilan data (captured_at) tidak valid atau tidak tersedia.")
        safe_captured_at = ""
    else:
        safe_captured_at = parsed_time.isoformat()

    if source_type == "measurement" and parsed_time is not None:
        if not is_fresh_measurement(safe_captured_at, now=now):
            if not explicitly_selected:
                raise ValueError(
                    f"Pengukuran deteksi dini ({source_id}) lebih lama dari {DEFAULT_MAX_MEASUREMENT_AGE_DAYS} hari."
                )
            missing.append(
                f"Data pengukuran diambil lebih dari {DEFAULT_MAX_MEASUREMENT_AGE_DAYS} hari yang lalu (dipilih eksplisit oleh pasien)."
            )

    validator = _SOURCE_VALIDATORS.get(source_type)
    if validator is None:
        raise ValueError(f"Tipe sumber evidence tidak dikenal: {source_type}")
    missing.extend(validator(facts))

    quality: EvidenceQuality = "complete" if not missing else "partial"
    return EvidenceItem(
        source_type=source_type,
        source_id=str(source_id),
        captured_at=safe_captured_at,
        title=title.strip() if _is_meaningful_str(title) else source_type.capitalize(),
        facts=facts,
        quality=quality,
        missing=missing,
    )
