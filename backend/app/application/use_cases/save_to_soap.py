"""Application use case for creating a new SOAP record or appending a dated entry to an existing one."""

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Dict, List, Literal, Optional
import asyncio
import uuid

from app.application.use_cases.collect_soap_evidence import (
    CollectSoapEvidenceUseCase,
    SoapSourcesInput,
)
from app.application.use_cases.generate_soap_narrative import (
    GenerateSoapNarrativeUseCase,
    SoapNarrativeResult,
)
from app.domain.entities.soap_evidence import EvidenceBundle
from app.domain.entities.soap_record import (
    AssessmentData,
    ObjectiveData,
    PlanData,
    SoapEntry,
    SoapMedicalRecord,
    SubjectiveData,
)
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.domain.services.soap_basis import build_basis, build_plain_summary
from app.domain.services.soap_sections import (
    build_structured_objective,
    build_subjective_qa,
    classify_source_kind,
    objective_omitted_reason,
    screening_plan_lines,
)
from app.domain.services.soap_wording import LEGAL_DISCLAIMER
from app.domain.services.soap_integrity import calculate_soap_integrity_hash, to_jsonable

@dataclass(frozen=True)
class SaveToSoapInput:
    """Input command for saving clinical evidence into a new or existing SOAP record."""

    user_id: str
    mode: Literal["new", "append"]
    sources: SoapSourcesInput
    target_record_id: Optional[str] = None


@dataclass(frozen=True)
class SaveToSoapResult:
    """Output DTO after persisting a new or updated SOAP record."""

    record: SoapMedicalRecord
    entry: SoapEntry
    bundle: EvidenceBundle


def _build_entry(bundle: EvidenceBundle, narrative: SoapNarrativeResult, now_iso: str) -> SoapEntry:
    sources_meta = [
        {
            "source_type": item.source_type,
            "source_id": item.source_id,
            "title": item.title,
            "captured_at": item.captured_at,
            "quality": item.quality,
        }
        for item in bundle.items
    ]
    return SoapEntry(
        entry_id=str(uuid.uuid4()),
        created_at=now_iso,
        sources=sources_meta,
        subjective_narrative=narrative.subjective_narrative,
        objective_narrative=narrative.objective_narrative,
        assessment_narrative=narrative.assessment_narrative,
        plan_narrative=narrative.plan_narrative,
        evidence_refs=narrative.evidence_refs,
        ai_status=narrative.ai_status,
        completeness_warnings=list(bundle.completeness),
        plain_summary=build_plain_summary(bundle),
        basis=build_basis(bundle),
    )


def _manual_complaint(bundle: EvidenceBundle) -> str:
    for item in bundle.items:
        if item.source_type == "manual_note":
            text = str(item.facts.get("note") or item.facts.get("text") or "").strip()
            if text:
                return text
    return ""


def _extract_chief_complaint(bundle: EvidenceBundle) -> str:
    for item in bundle.items:
        if item.source_type == "consultation":
            cc = str(item.facts.get("chief_complaint") or "").strip()
            if cc:
                return cc
    for item in bundle.items:
        if item.source_type == "screening":
            title = str(item.facts.get("module_title") or item.title).strip()
            if title:
                return title
    return bundle.items[0].title if bundle.items else "Pemeriksaan Klinis Mandiri"


def _extract_objective_sections(bundle: EvidenceBundle) -> ObjectiveData:
    vital_signs: Dict[str, Any] = {}
    lab_findings: List[Dict[str, Any]] = []
    skin_finding: Optional[Dict[str, Any]] = None
    wound_finding: Optional[Dict[str, Any]] = None

    for item in bundle.items:
        if item.source_type == "measurement":
            vital_signs[item.title] = {
                "measured_at": item.captured_at,
                "metrics": item.facts.get("metrics") or {},
                "quality_status": item.facts.get("quality_status", "unknown"),
            }
        elif item.source_type == "lab":
            raw_val = item.facts.get("value")
            if isinstance(raw_val, (int, float)) and not isinstance(raw_val, bool):
                lab_findings.append(
                    {
                        "test_name": str(item.facts.get("test_name") or ""),
                        "loinc_code": str(item.facts.get("loinc_code") or "-"),
                        "value": float(raw_val),
                        "unit": str(item.facts.get("unit") or ""),
                        "status": str(item.facts.get("status") or "unknown"),
                        "ref_range": str(item.facts.get("ref_range") or ""),
                    }
                )
        elif item.source_type == "skin" and skin_finding is None:
            conf = item.facts.get("confidence")
            skin_finding = {
                "predicted_class": str(item.facts.get("predicted_class") or ""),
                "risk_level": str(item.facts.get("risk_level") or "unknown"),
                "confidence": float(conf) if isinstance(conf, (int, float)) and not isinstance(conf, bool) else 0.0,
                "abcde_score": str(item.facts.get("abcde_score") or "-"),
            }
        elif item.source_type == "wound" and wound_finding is None:
            wound_finding = {
                "wound_type": str(item.facts.get("wound_type") or ""),
                "healing_phase": str(item.facts.get("healing_phase") or ""),
                "estimated_days": str(item.facts.get("estimated_days") or "-"),
                "infection_signs": item.facts.get("infection_signs"),
                "tetanus_risk": item.facts.get("tetanus_risk"),
                "emergency_level": item.facts.get("emergency_level"),
                "clinical_summary": str(item.facts.get("clinical_summary") or ""),
            }

    return ObjectiveData(
        vital_signs=vital_signs,
        lab_findings=lab_findings,
        skin_findings=skin_finding,
        wound_findings=wound_finding,
    )


def _extract_triage(bundle: EvidenceBundle) -> tuple[str, Optional[bool], List[str], Optional[str], Optional[int]]:
    urgency = "unknown"
    is_emergency: Optional[bool] = None
    cited_sources: List[str] = []
    onset_duration: Optional[str] = None
    pain_scale: Optional[int] = None

    for item in bundle.items:
        if item.source_type == "consultation":
            u = str(item.facts.get("urgency") or "unknown")
            if u in {"green", "yellow", "red", "unknown"}:
                urgency = u
            is_emergency = bool(item.facts.get("is_emergency", False))
            cited_sources.extend(str(s) for s in (item.facts.get("cited_sources") or []) if s)
            dur = item.facts.get("duration_days")
            if isinstance(dur, int):
                onset_duration = f"{dur} hari"
            ps = item.facts.get("pain_scale")
            if isinstance(ps, int) and 0 <= ps <= 10:
                pain_scale = ps
        elif item.source_type == "screening" and urgency == "unknown":
            risk = str(item.facts.get("risk_level") or "")
            risk_map = {"emergency": "red", "high": "red", "medium": "yellow", "low": "green"}
            urgency = risk_map.get(risk, "unknown")
            if risk == "emergency":
                is_emergency = True

    return urgency, is_emergency, cited_sources, onset_duration, pain_scale


def _new_record_sections(
    bundle: EvidenceBundle, narrative: SoapNarrativeResult
) -> tuple[SubjectiveData, ObjectiveData, AssessmentData, PlanData]:
    urgency, is_emergency, cited_sources, onset_duration, pain_scale = _extract_triage(bundle)
    kind = classify_source_kind(bundle)
    has_interview = any(i.source_type in {"consultation", "screening"} for i in bundle.items)
    manual = _manual_complaint(bundle)
    complaint_pending = kind in {"detection", "scan"} and not manual and not has_interview
    subjective = SubjectiveData(
        chief_complaint=manual if (manual and not has_interview) else ("" if complaint_pending else _extract_chief_complaint(bundle)),
        history_of_present_illness=narrative.subjective_narrative,
        allergies=list(bundle.profile.get("allergies") or []),
        chronic_conditions=list(bundle.profile.get("chronic_conditions") or []),
        onset_duration=onset_duration,
        pain_scale=pain_scale,
        source_kind=kind,
        qa=build_subjective_qa(bundle),
        complaint_pending=complaint_pending,
    )
    objective = _extract_objective_sections(bundle)
    objective = ObjectiveData(
        **{
            **objective.__dict__,
            "structured": build_structured_objective(bundle),
            "omitted_reason": objective_omitted_reason(bundle, kind),
        }
    )
    assessment = AssessmentData(
        primary_diagnosis={"icd10": "Belum ditetapkan", "name": "Pertimbangan klinis memerlukan konfirmasi dokter"},
        differential_diagnoses=[],
        triage_urgency=urgency,
        is_emergency=is_emergency,
        clinical_summary=narrative.assessment_narrative,
        cited_guidelines=cited_sources,
    )
    plan_lines = [line.lstrip("- ").strip() for line in narrative.plan_narrative.splitlines() if line.strip()]
    plan_lines = list(dict.fromkeys([*plan_lines, *screening_plan_lines(bundle)]))
    plan = PlanData(
        prescribed_medications=[],
        first_aid_and_care=plan_lines,
        referral_facility=None,
        doctor_instructions=narrative.plan_narrative,
    )
    return subjective, objective, assessment, plan


def _merge_sections(existing: SoapMedicalRecord, bundle: EvidenceBundle) -> tuple[SubjectiveData, ObjectiveData]:
    """Tambahkan tanya-jawab dan hasil pemeriksaan sumber baru ke bagian S/O catatan yang sudah ada."""
    new_kind = classify_source_kind(bundle)
    old_kind = existing.subjective.source_kind
    merged_kind = new_kind if not old_kind or old_kind == new_kind else "mixed"
    subjective = SubjectiveData(
        **{
            **existing.subjective.__dict__,
            "source_kind": merged_kind,
            "qa": [*existing.subjective.qa, *build_subjective_qa(bundle)],
        }
    )
    objective = ObjectiveData(
        **{
            **existing.objective.__dict__,
            "structured": [*existing.objective.structured, *build_structured_objective(bundle)],
            "omitted_reason": existing.objective.omitted_reason if merged_kind == "interview" and objective_omitted_reason(bundle, new_kind) else "",
        }
    )
    return subjective, objective


class SaveToSoapUseCase:
    """Create a new AI-narrated SOAP record or append a dated entry to an existing one."""

    def __init__(
        self,
        soap_repo: BaseSoapRepository,
        collector: CollectSoapEvidenceUseCase,
        narrator: GenerateSoapNarrativeUseCase,
    ) -> None:
        self.soap_repo = soap_repo
        self.collector = collector
        self.narrator = narrator

    async def execute(self, inp: SaveToSoapInput) -> SaveToSoapResult:
        if inp.mode not in {"new", "append"}:
            raise ValueError("Mode penyimpanan SOAP harus 'new' atau 'append'.")

        bundle, raw_profile = await self.collector.execute(inp.sources)
        if not bundle.items:
            raise ValueError(
                "Pilih minimal satu sumber data nyata (konsultasi, skrining, deteksi dini, lab, kulit, luka, atau catatan) untuk disimpan ke SOAP."
            )

        now_dt = datetime.now(timezone.utc)
        now_iso = now_dt.isoformat()

        if inp.mode == "new":
            return await self._create_new_record(inp, bundle, raw_profile, now_dt, now_iso)
        return await self._append_to_existing(inp, bundle, now_iso)

    async def _create_new_record(
        self,
        inp: SaveToSoapInput,
        bundle: EvidenceBundle,
        raw_profile: Dict[str, Any],
        now_dt: datetime,
        now_iso: str,
    ) -> SaveToSoapResult:
        narrative = await asyncio.to_thread(self.narrator.execute, bundle)
        entry = _build_entry(bundle, narrative, now_iso)

        subjective, objective, assessment, plan = _new_record_sections(bundle, narrative)

        record_id = str(uuid.uuid4())
        record_number = f"RM-{now_dt.strftime('%Y%m%d')}-{record_id[:6].upper()}"
        full_name = str(raw_profile.get("full_name") or "Pasien BantuSehat").strip() or "Pasien BantuSehat"

        draft = SoapMedicalRecord(
            id=record_id,
            record_number=record_number,
            user_id=inp.user_id,
            consultation_id=inp.sources.consultation_id,
            patient_name=full_name,
            patient_nik_masked="Belum tersedia",
            patient_age=bundle.profile.get("age"),
            patient_gender=bundle.profile.get("gender"),
            created_at=now_iso,
            subjective=subjective,
            objective=objective,
            assessment=assessment,
            plan=plan,
            integrity_hash_sha256="pending",
            verification_url="",
            legal_disclaimer=LEGAL_DISCLAIMER,
            entries=[entry],
            unified_summary=narrative.unified_summary,
            version=1,
            regular_medications=list(bundle.profile.get("regular_medications") or []),
            ai_status=narrative.ai_status,
        )
        final_hash = calculate_soap_integrity_hash(draft)
        record = SoapMedicalRecord(**{**draft.__dict__, "integrity_hash_sha256": final_hash})
        await self.soap_repo.save_soap_record(record)
        return SaveToSoapResult(record=record, entry=entry, bundle=bundle)

    async def _append_to_existing(
        self,
        inp: SaveToSoapInput,
        bundle: EvidenceBundle,
        now_iso: str,
    ) -> SaveToSoapResult:
        if not inp.target_record_id:
            raise ValueError("ID SOAP tujuan wajib diisi saat menambahkan ke SOAP yang sudah ada.")

        existing = await self.soap_repo.get_soap_record(inp.target_record_id)
        if existing is None:
            raise ValueError("Dokumen SOAP tujuan tidak ditemukan.")
        if existing.user_id != inp.user_id:
            raise PermissionError("Akses ditolak: Anda tidak memiliki izin mengubah dokumen SOAP ini.")

        previous_entries = [to_jsonable(e) for e in existing.entries]
        if not previous_entries:
            previous_entries = [
                {
                    "created_at": existing.created_at,
                    "assessment_narrative": existing.assessment.clinical_summary,
                    "objective_narrative": str(to_jsonable(existing.objective)),
                }
            ]

        narrative = await asyncio.to_thread(self.narrator.execute, bundle, previous_entries=previous_entries)
        entry = _build_entry(bundle, narrative, now_iso)

        updated_entries = [*existing.entries, entry]
        merged_subjective, merged_objective = _merge_sections(existing, bundle)
        merged_meds = list(
            dict.fromkeys(
                [*(existing.regular_medications or []), *(bundle.profile.get("regular_medications") or [])]
            )
        )
        draft = SoapMedicalRecord(
            **{
                **existing.__dict__,
                "entries": updated_entries,
                "subjective": merged_subjective,
                "objective": merged_objective,
                "unified_summary": narrative.unified_summary,
                "version": existing.version + 1,
                "regular_medications": merged_meds,
                "ai_status": narrative.ai_status,
            }
        )
        final_hash = calculate_soap_integrity_hash(draft)
        updated = SoapMedicalRecord(**{**draft.__dict__, "integrity_hash_sha256": final_hash})
        await self.soap_repo.update_soap_record(updated)
        return SaveToSoapResult(record=updated, entry=entry, bundle=bundle)
