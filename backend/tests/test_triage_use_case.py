import pytest
from app.domain.entities.triage import TriageFinding, TriageUrgency
from app.domain.entities.medicine import Medicine, DrugClass
from app.domain.repositories.base_triage_repository import BaseTriageRepository
from app.domain.repositories.base_medicine_repository import BaseMedicineRepository
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.dtos.medicine_dtos import MedicineSearchInput
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.application.use_cases.search_medicines import SearchMedicinesUseCase

# Mock InMemory Repository for Triage (Zero External Network Dependency)
class MockTriageRepository(BaseTriageRepository):
    def __init__(self):
        self.saved_sessions = []

    async def save_triage_session(self, user_id: str, finding: TriageFinding) -> str:
        self.saved_sessions.append((user_id, finding))
        return f"mock-session-{len(self.saved_sessions)}"

    async def get_latest_session(self, user_id: str):
        for uid, finding in reversed(self.saved_sessions):
            if uid == user_id:
                return finding
        return None

# Mock InMemory Repository for Medicine
class MockMedicineRepository(BaseMedicineRepository):
    def __init__(self, medicines):
        self._medicines = medicines

    async def search_by_keyword(self, query: str, limit: int = 10):
        q = query.lower()
        return [
            m for m in self._medicines 
            if q in m.generic_name.lower() or any(q in b.lower() for b in m.brand_names)
        ][:limit]

    async def get_by_id(self, medicine_id: int):
        for m in self._medicines:
            if m.id == medicine_id:
                return m
        return None

    async def get_by_category(self, drug_class: str, limit: int = 20):
        return [m for m in self._medicines if m.drug_class.value == drug_class][:limit]


@pytest.mark.asyncio
async def test_triage_red_flag_emergency_detection():
    """Memastikan Red Flag Kemenkes terdeteksi deterministik sebelum memanggil AI."""
    repo = MockTriageRepository()
    use_case = EvaluateTriageUseCase(repo)

    inp = TriageEvaluationInput(
        user_id="user-123",
        chief_complaint="Dada terasa seperti tertindih dan nyeri dada tembus ke punggung",
        duration_days=1,
        pain_scale=9
    )

    result = await use_case.execute(inp)

    assert result.urgency == TriageUrgency.RED
    assert result.is_emergency is True
    assert "119" in result.emergency_instruction
    assert len(result.cited_guidelines) > 0
    assert len(repo.saved_sessions) == 1


@pytest.mark.asyncio
async def test_triage_mild_condition():
    """Memastikan gejala ringan dikategorikan GREEN dengan panduan hidrasi."""
    repo = MockTriageRepository()
    use_case = EvaluateTriageUseCase(repo)

    inp = TriageEvaluationInput(
        user_id="user-456",
        chief_complaint="Sedikit bersin dan tenggorokan agak gatal baru tadi pagi",
        duration_days=1,
        pain_scale=2
    )

    result = await use_case.execute(inp)

    assert result.urgency == TriageUrgency.GREEN
    assert result.is_emergency is False
    assert result.emergency_instruction is None
    assert "pemantauan mandiri" in result.recommended_action.lower()


@pytest.mark.asyncio
async def test_medicine_search_enforces_bpom_online_purchase_lock():
    """Memastikan obat keras (antibiotik) dikunci secara ketat dari pembelian online."""
    sample_meds = [
        Medicine(
            id=1,
            generic_name="Parasetamol 500 mg",
            brand_names=["Panadol"],
            drug_class=DrugClass.BEBAS,
            indication="Demam & pusing",
            standard_dosage="3x sehari",
            contraindications=None,
            warnings=None,
            online_search_query="paracetamol",
            is_prescription_required=False
        ),
        Medicine(
            id=2,
            generic_name="Amoksisilin 500 mg",
            brand_names=["Amoxsan"],
            drug_class=DrugClass.KERAS,
            indication="Infeksi bakteri",
            standard_dosage="3x sehari habiskan",
            contraindications="Alergi penisilin",
            warnings="Wajib resep dokter",
            online_search_query="amoxicillin",
            is_prescription_required=True
        )
    ]

    repo = MockMedicineRepository(sample_meds)
    use_case = SearchMedicinesUseCase(repo)

    # Cari Parasetamol (Bebas)
    res_bebas = await use_case.execute(MedicineSearchInput(query="Parasetamol"))
    assert res_bebas.total_found == 1
    assert res_bebas.items[0].can_purchase_online is True

    # Cari Amoksisilin (Keras)
    res_keras = await use_case.execute(MedicineSearchInput(query="Amoksisilin"))
    assert res_keras.total_found == 1
    assert res_keras.items[0].can_purchase_online is False
    assert res_keras.items[0].is_prescription_required is True
