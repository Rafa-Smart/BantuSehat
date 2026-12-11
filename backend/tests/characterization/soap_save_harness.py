"""Recording fakes and scenarios for SaveToSoapUseCase and the narrative fallback (Task 6).

Time and uuid4 are frozen (see soap_preview_harness), so entry ids, record numbers,
timestamps and the integrity hash are deterministic.
"""

import asyncio
import copy
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

from soap_preview_harness import captured_logs, frozen_clock_and_uuid
from app.application.use_cases.collect_soap_evidence import SoapSourcesInput
from app.application.use_cases.generate_soap_narrative import GenerateSoapNarrativeUseCase
from app.application.use_cases.save_to_soap import SaveToSoapInput, SaveToSoapUseCase
from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem
from app.domain.entities.soap_record import (
    AssessmentData, ObjectiveData, PlanData, SoapMedicalRecord, SubjectiveData,
)


def item(source_type, source_id, facts, title=None, quality="complete"):
    return EvidenceItem(
        source_type=source_type, source_id=source_id, captured_at="2026-03-1%dT08:00:00+00:00" % (len(source_id) % 10),
        title=title or ("Judul " + source_id), facts=facts, quality=quality,
    )


RICH_BUNDLE = EvidenceBundle(
    profile={"age": 45, "gender": "male", "allergies": ["Penisilin", "Udang"],
             "chronic_conditions": ["Hipertensi"], "regular_medications": ["Amlodipin 5mg"]},
    items=[
        item("screening", "scr-1", {"risk_level": "medium", "score": 5, "summary": "Risiko sedang",
                                    "red_flags": ["Nyeri dada", " ", "Nyeri dada", "Sesak"],
                                    "module_title": "Skrining Jantung"}),
        item("consultation", "cons-1", {
            "chief_complaint": "Pusing berputar", "urgency": "yellow", "is_emergency": False,
            "cited_sources": ["PPK IDI", "", None, "WHO"], "duration_days": 3, "pain_scale": 4,
            "messages": [{"sender": "pasien", "content": "pesan %d" % i} for i in range(5)]
                        + [{"content": "tanpa pengirim"}, {"sender": "AI", "content": "dibuang"}],
        }),
        item("measurement", "m-1", {"metrics": {"bpm": 88}, "quality_status": "baik"}, title="Detak Jantung"),
        item("measurement", "m-2", {}, title="Tekanan Darah", quality="partial"),
        item("lab", "lab-1", {"test_name": "Hb", "loinc_code": "718-7", "value": 13, "unit": "g/dL",
                              "status": "normal", "ref_range": "12-16"}),
        item("lab", "lab-2", {"test_name": "Trombosit", "value": "90"}),
        item("lab", "lab-3", {"value": True}),
        item("lab", "lab-4", {"value": 1.5}),
        item("skin", "skin-1", {"predicted_class": "Nevus", "risk_level": "low", "confidence": 0.75,
                                "abcde_score": "A0B0"}),
        item("skin", "skin-2", {"predicted_class": "Abaikan", "confidence": 0.1}),
        item("wound", "wound-1", {"wound_type": "Lecet", "healing_phase": "inflamasi", "estimated_days": 7,
                                  "infection_signs": False, "tetanus_risk": "rendah",
                                  "emergency_level": "non_urgent", "clinical_summary": "Ringan"}),
        item("wound", "wound-2", {"wound_type": "Abaikan"}),
        item("manual_note", "note-1", {"note": "Sudah minum obat"}),
    ],
    completeness=["Lab tanpa rentang", "Skrining lama", "Foto buram", "a", "b", "c (tidak tampil)"],
)

SPARSE_SCREENING_BUNDLE = EvidenceBundle(
    profile={"age": None, "gender": "other"},
    items=[
        item("screening", "scr-9", {"risk_level": "emergency", "score": 9, "summary": "Darurat",
                                    "module_title": "  "}, title="Skrining Stroke"),
        item("consultation", "cons-9", {"chief_complaint": "  ", "urgency": "purple",
                                        "duration_days": "3", "pain_scale": 12}),
    ],
)

SCREENING_ONLY_BUNDLE = EvidenceBundle(
    profile={},
    items=[
        item("screening", "scr-5", {"risk_level": "high", "score": 6, "summary": "Tinggi", "module_title": None},
             title="Skrining Diabetes"),
        item("screening", "scr-6", {"risk_level": "low"}),
    ],
)

MEASUREMENT_ONLY_BUNDLE = EvidenceBundle(
    profile={"gender": None, "regular_medications": None},
    items=[item("measurement", "m-7", {"metrics": None}, title="Spirometri")],
)

UNKNOWN_SCREENING_BUNDLE = EvidenceBundle(
    profile={"gender": "female", "age": 30},
    items=[item("screening", "scr-7", {"risk_level": "aneh"}, title="Skrining X")],
)

EMPTY_TITLE_BUNDLE = EvidenceBundle(
    profile={},
    items=[item("screening", "scr-8", {"risk_level": "low"}, title="  ")],
)

NO_ITEMS_BUNDLE = EvidenceBundle(profile={"age": 20, "gender": "female"}, items=[], completeness=[])

NARRATIVE_SCENARIOS: Dict[str, tuple] = {
    "rich_no_previous": (RICH_BUNDLE, None),
    "rich_with_previous": (RICH_BUNDLE, [{"created_at": "x"}, {"created_at": "y"}]),
    "sparse_screening": (SPARSE_SCREENING_BUNDLE, []),
    "screening_only": (SCREENING_ONLY_BUNDLE, None),
    "measurement_only": (MEASUREMENT_ONLY_BUNDLE, None),
    "no_items": (NO_ITEMS_BUNDLE, None),
}


def run_narrative_fallback(bundle, previous_entries):
    with captured_logs() as logs:
        result = GenerateSoapNarrativeUseCase(None).execute(bundle, previous_entries=previous_entries)
    return result, list(logs)


AI_REPLY = {
    "subjective_narrative": "Pasien 45 tahun pusing 3 hari.",
    "objective_narrative": "Detak jantung 88.",
    "assessment_narrative": "Pertimbangan klinis perlu konfirmasi dokter. Nyeri dada",
    "plan_narrative": "- Kontrol tekanan darah\n\n  - Minum obat teratur  \n-- Cek ulang",
    "unified_summary": "Ringkasan 45 tahun.",
}


@dataclass
class SaveScenario:
    inp: SaveToSoapInput
    bundle: EvidenceBundle
    raw_profile: Dict[str, Any] = field(default_factory=dict)
    ai_replies: Optional[List[Any]] = None  # None -> no AI service (deterministic fallback)
    existing: Optional[SoapMedicalRecord] = None


@dataclass
class SaveRunResult:
    outcome: Any
    calls: List[tuple]
    logs: List[tuple]


class FakeCollector:
    def __init__(self, scenario: SaveScenario, calls: List[tuple]):
        self.s = scenario
        self.calls = calls

    async def execute(self, *args, **kwargs):
        self.calls.append(("collector.execute", args, kwargs))
        return copy.deepcopy(self.s.bundle), copy.deepcopy(self.s.raw_profile)


class FakeRepo:
    def __init__(self, scenario: SaveScenario, calls: List[tuple]):
        self.s = scenario
        self.calls = calls

    async def save_soap_record(self, *args, **kwargs):
        self.calls.append(("repo.save_soap_record", args, kwargs))

    async def update_soap_record(self, *args, **kwargs):
        self.calls.append(("repo.update_soap_record", args, kwargs))

    async def get_soap_record(self, *args, **kwargs):
        self.calls.append(("repo.get_soap_record", args, kwargs))
        return self.s.existing


class FakeAI:
    def __init__(self, replies: List[Any], calls: List[tuple]):
        self.replies = list(replies)
        self.calls = calls

    def generate_soap_narrative(self, payload):
        self.calls.append(("ai.generate_soap_narrative", copy.deepcopy(payload)))
        nxt = self.replies.pop(0)
        if isinstance(nxt, BaseException):
            raise nxt
        return nxt


def run_save(scenario: SaveScenario) -> SaveRunResult:
    calls: List[tuple] = []
    ai = FakeAI(scenario.ai_replies, calls) if scenario.ai_replies is not None else None
    use_case = SaveToSoapUseCase(
        FakeRepo(scenario, calls), FakeCollector(scenario, calls), GenerateSoapNarrativeUseCase(ai),
    )
    with captured_logs() as logs, frozen_clock_and_uuid():
        try:
            outcome = asyncio.run(use_case.execute(scenario.inp))
        except Exception as exc:  # noqa: BLE001 - characterized as data
            outcome = ("error", type(exc).__name__, str(exc))
    return SaveRunResult(outcome=outcome, calls=calls, logs=list(logs))


def _new(user="user-1", consultation_id="cons-1"):
    return SaveToSoapInput(
        user_id=user, mode="new",
        sources=SoapSourcesInput(user_id=user, consultation_id=consultation_id),
    )


EXISTING_RECORD = SoapMedicalRecord(
    id="rec-old", record_number="RM-20260101-ABCDEF", user_id="user-1", consultation_id=None,
    patient_name="Siti", patient_nik_masked="Belum tersedia", patient_age=45, patient_gender="male",
    created_at="2026-01-01T00:00:00+00:00",
    subjective=SubjectiveData(chief_complaint="Pusing", history_of_present_illness="-"),
    objective=ObjectiveData(), assessment=AssessmentData(primary_diagnosis={"icd10": "-", "name": "-"}),
    plan=PlanData(), integrity_hash_sha256="old", verification_url="", legal_disclaimer="L",
    regular_medications=["Amlodipin 5mg", "Metformin"], version=1,
)

SAVE_SCENARIOS: Dict[str, SaveScenario] = {
    "new_rich_fallback": SaveScenario(
        inp=_new(), bundle=RICH_BUNDLE,
        raw_profile={"full_name": "  Budi Santoso ", "nik": "3201999988887777"},
    ),
    "new_rich_ai": SaveScenario(
        inp=_new(), bundle=RICH_BUNDLE, raw_profile={"full_name": "Budi"},
        ai_replies=[{**AI_REPLY, "evidence_refs": ["consultation:cons-1"]}],
    ),
    "new_ai_guardrail_then_ok": SaveScenario(
        inp=_new(consultation_id=None), bundle=SPARSE_SCREENING_BUNDLE, raw_profile={"full_name": "   "},
        ai_replies=[{**AI_REPLY, "objective_narrative": "TD 999/111"},
                    {**AI_REPLY, "subjective_narrative": "Pasien 9.", "objective_narrative": "-",
                     "assessment_narrative": "Skor 9.", "unified_summary": "-"}],
    ),
    "new_ai_errors_then_fallback": SaveScenario(
        inp=_new(), bundle=SCREENING_ONLY_BUNDLE,
        ai_replies=[RuntimeError("down"), KeyError("x")],
    ),
    "new_ai_not_implemented": SaveScenario(
        inp=_new(), bundle=MEASUREMENT_ONLY_BUNDLE, ai_replies=[NotImplementedError()],
    ),
    "new_unknown_screening": SaveScenario(inp=_new(), bundle=UNKNOWN_SCREENING_BUNDLE),
    "new_empty_title": SaveScenario(inp=_new(), bundle=EMPTY_TITLE_BUNDLE),
    "new_no_items": SaveScenario(inp=_new(), bundle=NO_ITEMS_BUNDLE),
    "invalid_mode": SaveScenario(
        inp=SaveToSoapInput(user_id="user-1", mode="replace", sources=SoapSourcesInput(user_id="user-1")),
        bundle=RICH_BUNDLE,
    ),
    "append_without_target": SaveScenario(
        inp=SaveToSoapInput(user_id="user-1", mode="append", sources=SoapSourcesInput(user_id="user-1")),
        bundle=SCREENING_ONLY_BUNDLE,
    ),
    "append_target_missing": SaveScenario(
        inp=SaveToSoapInput(user_id="user-1", mode="append", target_record_id="rec-x",
                            sources=SoapSourcesInput(user_id="user-1")),
        bundle=SCREENING_ONLY_BUNDLE,
    ),
    "append_to_existing_fallback": SaveScenario(
        inp=SaveToSoapInput(user_id="user-1", mode="append", target_record_id="rec-old",
                            sources=SoapSourcesInput(user_id="user-1")),
        bundle=SCREENING_ONLY_BUNDLE, existing=EXISTING_RECORD,
    ),
}
