"""Unit tests for CollectSoapEvidenceUseCase, GenerateSoapNarrativeUseCase, and SaveToSoapUseCase."""

from typing import Any, Dict, List, Optional
import pytest

from app.application.use_cases.collect_soap_evidence import (
    CollectSoapEvidenceUseCase,
    SoapSourcesInput,
)
from app.application.use_cases.generate_soap_narrative import GenerateSoapNarrativeUseCase
from app.application.use_cases.save_to_soap import SaveToSoapInput, SaveToSoapUseCase
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService
from app.domain.repositories.base_soap_repository import BaseSoapRepository
from app.domain.services.soap_integrity import calculate_soap_integrity_hash


class FakeSoapRepository(BaseSoapRepository):
    def __init__(self) -> None:
        self.records: Dict[str, SoapMedicalRecord] = {}
        self.latest_screening_called = False

    async def get_patient_profile(self, user_id: str) -> Dict[str, Any]:
        return {
            "id": user_id,
            "full_name": "Rahasia Nama Pasien",
            "nik": "3201999988887777",
            "address": "Jl. Rahasia No. 1",
            "phone_number": "081122334455",
            "age": 45,
            "gender": "male",
            "allergies": ["Sulfa"],
            "chronic_conditions": ["Diabetes Melitus Tipe 2"],
            "regular_medications": ["Metformin 500mg"],
        }

    async def get_consultation_data(self, user_id: str, consultation_id: str) -> Optional[Dict[str, Any]]:
        return None

    async def get_consultation_full_data(self, user_id: str, consultation_id: str) -> Optional[Dict[str, Any]]:
        if consultation_id != "cons-1":
            return None
        return {
            "id": "cons-1",
            "user_id": user_id,
            "chief_complaint": "Pusing dan lemas",
            "urgency": "yellow",
            "is_emergency": False,
            "duration_days": 3,
            "pain_scale": 4,
            "cited_sources": ["Kemenkes PNPK DM"],
            "created_at": "2026-12-07T01:00:00+00:00",
            "messages": [
                {"sender": "pasien", "content": "Saya pusing sejak 3 hari lalu."},
                {"sender": "AI", "content": "Apakah Anda sudah cek gula darah hari ini?"},
            ],
            "truncated": False,
        }

    async def get_latest_screening_record(self, user_id: str) -> Optional[Dict[str, Any]]:
        self.latest_screening_called = True
        raise AssertionError("Collector must NEVER implicitly fetch latest screening record!")

    async def get_screening_record_by_id(self, user_id: str, record_id: str) -> Optional[Dict[str, Any]]:
        if record_id != "scr-1":
            return None
        return {
            "id": "scr-1",
            "user_id": user_id,
            "module_title": "Skrining Risiko Kardiovaskular",
            "risk_level": "high",
            "score": 8,
            "title": "Risiko Tinggi",
            "summary": "Pasien mengalami nyeri dada saat aktivitas.",
            "answers": {"nyeri_dada": "ya", "sesak": "ya"},
            "triggered_rules": ["R1: nyeri dada + sesak"],
            "red_flags": ["Nyeri dada menjalar ke lengan kiri"],
            "created_at": "2026-12-07T02:00:00+00:00",
        }

    async def get_measurements_by_ids(self, user_id: str, record_ids: List[str]) -> List[Dict[str, Any]]:
        return [
            {
                "id": rid,
                "user_id": user_id,
                "instrument_id": "blood_pressure",
                "quality_status": "valid",
                "result": {"systolic": 145, "diastolic": 92},
                "measured_at": "2026-12-07T02:30:00+00:00",
            }
            for rid in record_ids
        ]

    async def get_patient_lab_records(
        self, user_id: str, consultation_id: Optional[str] = None, record_ids: Optional[List[str]] = None
    ) -> List[Dict[str, Any]]:
        return [
            {
                "id": rid,
                "user_id": user_id,
                "test_name": f"Glukosa-{idx}",
                "loinc_code": "1558-6",
                "value": 180 + idx,
                "unit": "mg/dL",
                "status": "high",
                "ref_range": "70-99",
                "created_at": "2026-12-07T03:00:00+00:00",
            }
            for idx, rid in enumerate(record_ids or [])
        ]

    async def get_patient_skin_records(
        self, user_id: str, consultation_id: Optional[str] = None, record_ids: Optional[List[str]] = None
    ) -> List[Dict[str, Any]]:
        return []

    async def get_patient_wound_records(
        self, user_id: str, consultation_id: Optional[str] = None, record_ids: Optional[List[str]] = None
    ) -> List[Dict[str, Any]]:
        return []

    async def save_soap_record(self, record: SoapMedicalRecord) -> str:
        self.records[record.id] = record
        return record.id

    async def update_soap_record(self, record: SoapMedicalRecord) -> str:
        self.records[record.id] = record
        return record.id

    async def get_soap_record(self, record_id: str) -> Optional[SoapMedicalRecord]:
        return self.records.get(record_id)

    async def list_soap_records(self, user_id: str, limit: int = 50) -> List[SoapMedicalRecord]:
        return [r for r in self.records.values() if r.user_id == user_id]


class RecordingAIService(BaseClinicalAIService):
    def __init__(self, responses: List[Dict[str, Any]]) -> None:
        self.responses = list(responses)
        self.seen_payloads: List[Dict[str, Any]] = []

    def generate_embedding(self, text: str) -> List[float]:
        return [0.0]

    def generate_clinical_response(
        self,
        user_message: str,
        context_chunks: List[MedicalKnowledgeChunk],
        history: Optional[List[dict]] = None,
        screening_context: Optional[dict] = None,
        clinical_context: Optional[dict] = None,
    ) -> str:
        return "ok"

    def generate_lab_interpretation(
        self, abnormal_items: list, context_chunks: Optional[List[MedicalKnowledgeChunk]] = None
    ) -> str:
        return "ok"

    def generate_soap_narrative(self, evidence_payload: dict) -> dict:
        self.seen_payloads.append(evidence_payload)
        if not self.responses:
            raise RuntimeError("AI down")
        nxt = self.responses.pop(0)
        if isinstance(nxt, Exception):
            raise nxt
        return nxt


@pytest.mark.asyncio
async def test_collector_uses_explicit_ids_all_records_and_both_chat_sides() -> None:
    repo = FakeSoapRepository()
    collector = CollectSoapEvidenceUseCase(repo)
    bundle, _ = await collector.execute(
        SoapSourcesInput(
            user_id="user-1",
            consultation_id="cons-1",
            lab_record_ids=["lab-a", "lab-b"],
        )
    )

    assert not repo.latest_screening_called
    source_types = [item.source_type for item in bundle.items]
    assert source_types == ["consultation", "lab", "lab"]
    chat_msgs = bundle.items[0].facts["messages"]
    assert any(m["sender"] == "pasien" for m in chat_msgs)
    assert any(m["sender"] == "AI" for m in chat_msgs)
    assert bundle.profile["regular_medications"] == ["Metformin 500mg"]


def test_narrative_guardrail_rejects_invented_numbers_and_falls_back() -> None:
    repo_bundle_ai = RecordingAIService(
        responses=[
            {
                "subjective_narrative": "Pasien berusia 45 tahun.",
                "objective_narrative": "Tekanan darah tercatat 999/888 mmHg.",  # hallucinated!
                "assessment_narrative": "Pertimbangan klinis perlu konfirmasi dokter.",
                "plan_narrative": "- Konsultasi dokter.",
                "unified_summary": "Ringkasan.",
                "evidence_refs": ["measurement:m-1"],
            },
            {
                "subjective_narrative": "Pasien berusia 45 tahun.",
                "objective_narrative": "Tekanan darah tercatat 777/666 mmHg.",  # still hallucinated!
                "assessment_narrative": "Pertimbangan klinis perlu konfirmasi dokter.",
                "plan_narrative": "- Konsultasi dokter.",
                "unified_summary": "Ringkasan.",
                "evidence_refs": ["measurement:m-1"],
            },
        ]
    )
    narrator = GenerateSoapNarrativeUseCase(repo_bundle_ai)

    from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem

    bundle = EvidenceBundle(
        profile={"age": 45, "gender": "male", "allergies": [], "chronic_conditions": [], "regular_medications": []},
        items=[
            EvidenceItem(
                source_type="screening",
                source_id="scr-1",
                captured_at="2026-12-07T02:00:00+00:00",
                title="Skrining",
                facts={"red_flags": ["Nyeri dada menjalar ke lengan kiri"], "risk_level": "high", "score": 8, "summary": "Nyeri"},
                quality="complete",
            )
        ],
    )
    res = narrator.execute(bundle)

    assert len(repo_bundle_ai.seen_payloads) == 2
    assert res.ai_status == "fallback"
    assert "Nyeri dada menjalar ke lengan kiri" in res.assessment_narrative


@pytest.mark.asyncio
async def test_save_to_soap_new_and_append_with_anti_idor_and_no_pii_to_llm() -> None:
    repo = FakeSoapRepository()
    valid_ai_reply = {
        "subjective_narrative": "Pasien usia 45 tahun mengeluh pusing sejak 3 hari dengan riwayat Diabetes Melitus Tipe 2 dan obat rutin Metformin 500mg.",
        "objective_narrative": "Tekanan darah 145/92 mmHg menunjukkan peningkatan tekanan darah.",
        "assessment_narrative": "Pertimbangan klinis memerlukan konfirmasi dokter terkait keluhan pusing dan tekanan darah 145/92.",
        "plan_narrative": "- Evaluasi tekanan darah ulang oleh dokter.",
        "unified_summary": "Pasien usia 45 tahun dengan keluhan pusing 3 hari dan TD 145/92 mmHg.",
        "evidence_refs": ["consultation:cons-1", "measurement:m-1"],
    }
    ai = RecordingAIService([valid_ai_reply, valid_ai_reply])
    use_case = SaveToSoapUseCase(repo, CollectSoapEvidenceUseCase(repo), GenerateSoapNarrativeUseCase(ai))

    created = await use_case.execute(
        SaveToSoapInput(
            user_id="user-1",
            mode="new",
            sources=SoapSourcesInput(
                user_id="user-1",
                consultation_id="cons-1",
                measurement_record_ids=["m-1"],
            ),
        )
    )
    assert created.record.version == 1
    assert len(created.record.entries) == 1
    assert created.record.ai_status == "ai"
    assert created.record.regular_medications == ["Metformin 500mg"]
    assert calculate_soap_integrity_hash(created.record) == created.record.integrity_hash_sha256

    # Verify NO PII leaked into LLM payload
    payload_str = str(ai.seen_payloads[0])
    assert "Rahasia Nama Pasien" not in payload_str
    assert "3201999988887777" not in payload_str
    assert "Jl. Rahasia" not in payload_str
    assert "081122334455" not in payload_str

    # Append as same owner succeeds & bumps version
    appended = await use_case.execute(
        SaveToSoapInput(
            user_id="user-1",
            mode="append",
            target_record_id=created.record.id,
            sources=SoapSourcesInput(
                user_id="user-1",
                screening_record_id="scr-1",
            ),
        )
    )
    assert appended.record.id == created.record.id
    assert appended.record.version == 2
    assert len(appended.record.entries) == 2
    assert "Nyeri dada menjalar ke lengan kiri" in appended.record.entries[1].assessment_narrative
    assert calculate_soap_integrity_hash(appended.record) == appended.record.integrity_hash_sha256

    # Append as different user MUST fail (anti-IDOR)
    with pytest.raises(PermissionError):
        await use_case.execute(
            SaveToSoapInput(
                user_id="attacker-user",
                mode="append",
                target_record_id=created.record.id,
                sources=SoapSourcesInput(
                    user_id="attacker-user",
                    manual_note="Catatan suntikan palsu",
                ),
            )
        )
