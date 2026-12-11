"""SOAP preview steps 5-6: Assessment (ICD-10 left to clinicians) and Plan with a non-blocking radar lookup."""

import asyncio
import logging
from typing import Any, Dict, List, Optional

from app.application.dtos.radar_dtos import HealthcareFacilityDTO, RadarQueryInput
from app.application.dtos.soap_dtos import GenerateSoapInput
from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.domain.entities.soap_record import AssessmentData, PlanData

# Keeps the original logger name so existing log routing is unchanged.
logger = logging.getLogger("healty.generate_soap_preview")


def build_assessment(urgency: str, is_emergency: Optional[bool], cited_sources: List[str]) -> AssessmentData:
    """Step 5: the preview never sets a diagnosis; it only carries triage data."""
    primary_dx = {"icd10": "Belum ditetapkan", "name": "Belum dinilai oleh tenaga kesehatan"}
    diff_dx: List[Dict[str, str]] = []
    clinical_summary = (
        "Lembar ini merangkum data yang tercatat. Diagnosis dan penilaian klinis "
        "belum ditetapkan oleh tenaga kesehatan."
    )
    return AssessmentData(
        primary_diagnosis=primary_dx,
        differential_diagnoses=diff_dx,
        triage_urgency=urgency,
        is_emergency=is_emergency,
        clinical_summary=clinical_summary,
        cited_guidelines=cited_sources,
    )


def reminder_care_steps(reminder_rows: Any) -> List[str]:
    steps: List[str] = []
    for rem in reminder_rows:
        title = rem.get("title")
        if isinstance(title, str) and title.strip():
            times = rem.get("times") if isinstance(rem.get("times"), list) else []
            time_str = f" ({', '.join(str(t) for t in times if t)})" if times else ""
            steps.append(f"Pengingat aktif: {title.strip()}{time_str}")
    return steps


def _facility_payload(top_fac: HealthcareFacilityDTO) -> Dict[str, Any]:
    return {
        "facility_name": top_fac.name,
        "type": top_fac.type,
        "address": top_fac.address,
        "phone": top_fac.phone_number,
        "distance_km": top_fac.distance_km,
        "google_maps_url": top_fac.google_maps_url,
        "is_emergency_room": (
            top_fac.has_emergency_room is True
            and top_fac.source.startswith("Terverifikasi Kemenkes;")
        ),
        "source": top_fac.source,
    }


async def find_referral_facility(
    radar_use_case: Optional[FindNearbyFacilitiesUseCase], inp: GenerateSoapInput
) -> Optional[Dict[str, Any]]:
    """Nearest non-pharmacy facility; any radar failure or timeout is logged and skipped."""
    if radar_use_case is None or inp.patient_latitude is None or inp.patient_longitude is None:
        return None
    try:
        radar_res = await asyncio.wait_for(
            radar_use_case.execute(
                RadarQueryInput(latitude=inp.patient_latitude, longitude=inp.patient_longitude, radius_km=5.0)
            ),
            timeout=2.0,
        )
        suitable_facilities = [f for f in radar_res.facilities if f.type != "pharmacy"]
        if suitable_facilities:
            return _facility_payload(suitable_facilities[0])
    except Exception as exc:
        # Kegagalan jaringan atau timeout faskes tidak boleh menggagalkan pratinjau SOAP
        logger.warning("Pencarian faskes rujukan untuk SOAP dilewati (%s).", type(exc).__name__)
    return None


def build_plan(first_aid_steps: List[str], referral_facility: Optional[Dict[str, Any]]) -> PlanData:
    """Step 6: no prescriptions; first aid, reminders and the referral facility."""
    prescribed_meds: List[Dict[str, Any]] = []
    return PlanData(
        prescribed_medications=prescribed_meds,
        first_aid_and_care=first_aid_steps,
        referral_facility=referral_facility,
        doctor_instructions="Konsultasikan lembar SOAP dan hasil lab ini ke dokter jaga di faskes tujuan.",
    )
