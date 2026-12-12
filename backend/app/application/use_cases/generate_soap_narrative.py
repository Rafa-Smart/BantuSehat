"""Application use case for generating descriptive, evidence-grounded SOAP clinical narratives."""

from dataclasses import dataclass, field
import logging
import re
from typing import Any, Dict, List, Optional, Set, Tuple

from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService
from app.domain.services.soap_basis import describe_item
from app.domain.services.soap_integrity import to_jsonable

logger = logging.getLogger("healty.generate_soap_narrative")

_NUMBER_RE = re.compile(r"\b\d+(?:[.,]\d+)?\b")
_BULLET_ORDINAL_RE = re.compile(r"(?m)^\s*(\d+)\.\s")


@dataclass(frozen=True)
class SoapNarrativeResult:
    """Structured narrative output returned by AI or deterministic fallback."""

    subjective_narrative: str
    objective_narrative: str
    assessment_narrative: str
    plan_narrative: str
    unified_summary: str
    evidence_refs: List[str] = field(default_factory=list)
    ai_status: str = "ai"  # "ai" | "fallback"
    red_flags: List[str] = field(default_factory=list)


def _normalize_num_token(token: str) -> str:
    return token.replace(",", ".")


def extract_numbers_from_data(data: Any) -> Set[str]:
    """Collect all numeric tokens present in structured evidence data."""
    found: Set[str] = set()
    if isinstance(data, bool):
        return found
    if isinstance(data, (int, float)):
        text = str(data)
        found.add(text)
        if text.endswith(".0"):
            found.add(text[:-2])
        return found
    if isinstance(data, str):
        for match in _NUMBER_RE.findall(data):
            norm = _normalize_num_token(match)
            found.add(norm)
            if norm.endswith(".0"):
                found.add(norm[:-2])
        return found
    if isinstance(data, dict):
        for v in data.values():
            found.update(extract_numbers_from_data(v))
    elif isinstance(data, (list, tuple)):
        for item in data:
            found.update(extract_numbers_from_data(item))
    return found


def find_ungrounded_numbers(narrative_sections: Dict[str, Any], allowed_numbers: Set[str]) -> List[str]:
    """Return numeric tokens in AI narrative that do not exist in the source evidence."""
    ungrounded: List[str] = []
    for key in (
        "subjective_narrative",
        "objective_narrative",
        "assessment_narrative",
        "plan_narrative",
        "unified_summary",
    ):
        text = str(narrative_sections.get(key) or "")
        # Strip numbered list prefixes like "1. " so list indices are not flagged.
        stripped = _BULLET_ORDINAL_RE.sub(" ", text)
        for match in _NUMBER_RE.findall(stripped):
            norm = _normalize_num_token(match)
            if norm not in allowed_numbers:
                ungrounded.append(match)
    return ungrounded


def collect_verbatim_red_flags(bundle: EvidenceBundle) -> List[str]:
    """Extract all screening red_flags verbatim from the validated evidence bundle."""
    flags: List[str] = []
    seen: Set[str] = set()
    for item in bundle.items:
        if item.source_type != "screening":
            continue
        raw_flags = item.facts.get("red_flags") or []
        for flag in raw_flags:
            text = str(flag).strip()
            if text and text not in seen:
                seen.add(text)
                flags.append(text)
    return flags


def _ensure_verbatim_red_flags(assessment: str, red_flags: List[str]) -> str:
    if not red_flags:
        return assessment
    missing_flags = [flag for flag in red_flags if flag not in assessment]
    if not missing_flags:
        return assessment
    block = "\n\nTanda Bahaya (Verbatim Aturan Skrining):\n" + "\n".join(f"- {f}" for f in missing_flags)
    return f"{assessment.rstrip()}{block}"


class GenerateSoapNarrativeUseCase:
    """Build de-identified evidence payload, call clinical AI with guardrails, and fall back safely."""

    def __init__(self, ai_service: Optional[BaseClinicalAIService] = None) -> None:
        self.ai_service = ai_service

    def execute(
        self,
        bundle: EvidenceBundle,
        previous_entries: Optional[List[Dict[str, Any]]] = None,
    ) -> SoapNarrativeResult:
        """Generate descriptive SOAP narrative with numeric grounding and deterministic fallback."""
        verbatim_flags = collect_verbatim_red_flags(bundle)
        evidence_payload = self._build_ai_payload(bundle, previous_entries or [])
        allowed_numbers = extract_numbers_from_data(evidence_payload)

        if self.ai_service is not None:
            for attempt in range(2):
                try:
                    raw = self.ai_service.generate_soap_narrative(evidence_payload)
                    ungrounded = find_ungrounded_numbers(raw, allowed_numbers)
                    if ungrounded:
                        logger.warning(
                            "Guardrail narasi SOAP menolak angka di luar evidence (attempt=%d): %s",
                            attempt + 1,
                            ungrounded[:5],
                        )
                        evidence_payload = {
                            **evidence_payload,
                            "guardrail_retry_note": (
                                "Percobaan sebelumnya mengandung angka yang tidak ada di evidence: "
                                + ", ".join(ungrounded[:5])
                                + ". Gunakan HANYA angka dari evidence."
                            ),
                        }
                        continue

                    assessment = _ensure_verbatim_red_flags(raw["assessment_narrative"], verbatim_flags)
                    refs = raw.get("evidence_refs") or [
                        f"{item.source_type}:{item.source_id}" for item in bundle.items
                    ]
                    return SoapNarrativeResult(
                        subjective_narrative=raw["subjective_narrative"],
                        objective_narrative=raw["objective_narrative"],
                        assessment_narrative=assessment,
                        plan_narrative=raw["plan_narrative"],
                        unified_summary=raw["unified_summary"],
                        evidence_refs=refs,
                        ai_status="ai",
                        red_flags=verbatim_flags,
                    )
                except NotImplementedError:
                    break
                except Exception as exc:
                    logger.warning("AI narasi SOAP gagal (attempt=%d, %s).", attempt + 1, type(exc).__name__)

        return self._build_deterministic_fallback(bundle, verbatim_flags, previous_entries or [])

    @staticmethod
    def _build_ai_payload(
        bundle: EvidenceBundle,
        previous_entries: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        return {
            "patient_profile_deidentified": to_jsonable(bundle.profile),
            "completeness_warnings": list(bundle.completeness),
            "evidence_items": [to_jsonable(item) for item in bundle.items],
            "previous_entries": [
                {
                    "created_at": entry.get("created_at", ""),
                    "assessment_narrative": entry.get("assessment_narrative", ""),
                    "objective_narrative": entry.get("objective_narrative", ""),
                }
                for entry in previous_entries
            ],
        }

    @staticmethod
    def _build_deterministic_fallback(
        bundle: EvidenceBundle,
        verbatim_flags: List[str],
        previous_entries: List[Dict[str, Any]],
    ) -> SoapNarrativeResult:
        subj_parts, obj_parts, refs = _fallback_evidence_parts(bundle)
        if not obj_parts:
            obj_parts.append("Belum ada data pemeriksaan objektif (alat deteksi dini, lab, kulit, atau luka) yang dilampirkan.")

        entry_count = len(previous_entries) + 1
        unified = (
            f"Rekam SOAP berisi {entry_count} entri klinis. "
            f"Entri terbaru mencakup {len(bundle.items)} sumber data terverifikasi. "
            "Ringkasan disusun dalam mode cadangan deterministik dan memerlukan tinjauan dokter."
        )

        return SoapNarrativeResult(
            subjective_narrative="\n".join(subj_parts),
            objective_narrative="\n".join(obj_parts),
            assessment_narrative=_fallback_assessment(bundle, verbatim_flags),
            plan_narrative=_FALLBACK_PLAN,
            unified_summary=unified,
            evidence_refs=refs,
            ai_status="fallback",
            red_flags=verbatim_flags,
        )


_FALLBACK_PLAN = (
    "- Bawa catatan ini saat berkonsultasi dan ceritakan keluhan Anda langsung kepada dokter.\n"
    "- Beri tahu dokter tentang alergi, penyakit yang sudah ada, dan obat rutin yang Anda minum.\n"
    "- Bawa hasil pemeriksaan asli (misalnya hasil lab) agar dokter dapat memeriksanya."
)


def _fallback_profile_line(profile: Dict[str, Any]) -> str:
    age_str = f"{profile['age']} tahun" if profile.get("age") is not None else "usia belum tercatat"
    gender_map = {"male": "Laki-laki", "female": "Perempuan"}
    gender_str = gender_map.get(str(profile.get("gender") or ""), "jenis kelamin belum tercatat")
    allergies_str = ", ".join(profile.get("allergies") or []) or "belum diisi"
    chronic_str = ", ".join(profile.get("chronic_conditions") or []) or "belum diisi"
    meds_str = ", ".join(profile.get("regular_medications") or []) or "belum diisi"
    return (
        f"Pasien ({gender_str}, {age_str}). Riwayat alergi: {allergies_str}. "
        f"Penyakit kronis: {chronic_str}. Obat rutin: {meds_str}."
    )


def _fallback_evidence_parts(bundle: EvidenceBundle) -> Tuple[List[str], List[str], List[str]]:
    """Render each evidence item into subjective or objective lines, collecting evidence refs."""
    subj_parts: List[str] = [_fallback_profile_line(bundle.profile)]
    obj_parts: List[str] = []
    refs: List[str] = []

    for item in bundle.items:
        refs.append(f"{item.source_type}:{item.source_id}")
        if item.source_type == "consultation":
            complaint = item.facts.get("chief_complaint") or "-"
            subj_parts.append(f"Keluhan utama konsultasi ({item.captured_at}): {complaint}.")
            msgs = item.facts.get("messages") or []
            for msg in msgs[:6]:
                subj_parts.append(f"[{msg.get('sender', 'pasien')}] {msg.get('content', '')}")
        elif item.source_type == "screening":
            subj_parts.append(
                f"Skrining ({item.title}, {item.captured_at}): risiko {item.facts.get('risk_level')}, "
                f"skor {item.facts.get('score')}. Ringkasan: {item.facts.get('summary')}"
            )
        elif item.source_type == "manual_note":
            subj_parts.append(f"Catatan pasien ({item.captured_at}): {item.facts.get('note')}")
        else:
            detail = " ".join(describe_item(item))
            obj_parts.append(f"- {item.title} ({str(item.captured_at)[:10]}, kualitas {item.quality}): {detail}")
    return subj_parts, obj_parts, refs


def _fallback_assessment(bundle: EvidenceBundle, verbatim_flags: List[str]) -> str:
    completeness_note = ""
    if bundle.completeness:
        completeness_note = " Catatan kelengkapan data: " + "; ".join(bundle.completeness[:5]) + "."

    assessment = (
        "Bagian ini belum berisi penilaian medis. Catatan disusun otomatis dari data yang Anda simpan "
        "karena layanan AI sedang tidak tersedia. Dokter perlu menilai arti keluhan dan hasil di atas."
        + completeness_note
    )
    return _ensure_verbatim_red_flags(assessment, verbatim_flags)
