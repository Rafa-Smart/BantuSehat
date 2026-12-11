"""SOAP preview step 4: DermaScan skin and WoundScan wound findings for the Objective section."""

import math
from typing import Any, Dict, List, Optional, Tuple

from app.application.dtos.soap_dtos import GenerateSoapInput
from app.application.use_cases.soap_preview.record_scope import fetch_scoped_records
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.skin_record import LesionRiskLevel
from app.domain.repositories.base_soap_repository import BaseSoapRepository

_INVALID_STEPS = "Langkah pertolongan pertama pada rekam luka tidak valid."


def skin_finding(top_skin: Dict[str, Any]) -> Dict[str, Any]:
    confidence = top_skin.get("confidence")
    try:
        risk_level = LesionRiskLevel(top_skin.get("risk_level"))
    except (ValueError, TypeError):
        raise ThirdPartyServiceError("Tingkat risiko DermaScan tersimpan tidak valid.") from None
    if (
        not isinstance(top_skin.get("predicted_class"), str)
        or not top_skin["predicted_class"].strip()
        or isinstance(confidence, bool)
        or not isinstance(confidence, (int, float))
        or not math.isfinite(confidence)
        or not 0 <= confidence <= 1
    ):
        raise ThirdPartyServiceError("Data DermaScan tersimpan tidak lengkap.")
    return {
        "predicted_class": top_skin["predicted_class"].strip(),
        "risk_level": risk_level.value,
        "confidence": float(confidence),
        "abcde_score": top_skin.get("abcde_score") or "Belum tercatat",
    }


async def collect_skin_finding(
    soap_repo: BaseSoapRepository, inp: GenerateSoapInput
) -> Tuple[Any, Optional[Dict[str, Any]]]:
    """Return the validated skin records and the finding of the first one."""
    skin_records = await fetch_scoped_records(
        soap_repo.get_patient_skin_records, inp, inp.skin_record_ids
    )
    finding = None
    if skin_records and len(skin_records) > 0:
        finding = skin_finding(skin_records[0])
    return skin_records, finding


def render_first_aid_steps(raw_steps: Any) -> List[str]:
    if not isinstance(raw_steps, list):
        raise ThirdPartyServiceError(_INVALID_STEPS)
    rendered: List[str] = []
    for step in raw_steps:
        if (
            not isinstance(step, dict)
            or not isinstance(step.get("title"), str)
            or not step["title"].strip()
            or not isinstance(step.get("instruction"), str)
            or not step["instruction"].strip()
            or (step.get("warning") is not None and not isinstance(step.get("warning"), str))
        ):
            raise ThirdPartyServiceError(_INVALID_STEPS)
        rendered_step = f"{step['title'].strip()}: {step['instruction'].strip()}"
        warning = step.get("warning")
        if isinstance(warning, str) and warning.strip():
            rendered_step += f" Peringatan: {warning.strip()}"
        rendered.append(rendered_step)
    return rendered


def wound_finding(top_wound: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "wound_type": top_wound["wound_type"].strip(),
        "healing_phase": "Belum dapat dinilai dari satu foto",
        "estimated_days": "Belum diketahui",
        "infection_signs": top_wound["infection_signs"],
        "tetanus_risk": top_wound.get("tetanus_risk"),
        "emergency_level": top_wound.get("emergency_level"),
        "clinical_summary": top_wound.get("clinical_summary"),
    }


async def collect_wound_finding(
    soap_repo: BaseSoapRepository, inp: GenerateSoapInput
) -> Tuple[Any, Optional[Dict[str, Any]], List[str]]:
    """Return the validated wound records, the first one's finding and its first-aid steps."""
    wound_records = await fetch_scoped_records(
        soap_repo.get_patient_wound_records, inp, inp.wound_record_ids
    )
    finding = None
    first_aid_steps: List[str] = []
    if wound_records and len(wound_records) > 0:
        top_wound = wound_records[0]
        if (
            not isinstance(top_wound.get("wound_type"), str)
            or not top_wound["wound_type"].strip()
            or not isinstance(top_wound.get("infection_signs"), bool)
        ):
            raise ThirdPartyServiceError("Data WoundScan tersimpan tidak lengkap.")
        first_aid_steps = render_first_aid_steps(top_wound.get("first_aid_steps", []))
        finding = wound_finding(top_wound)
    return wound_records, finding, first_aid_steps
