"""Alur chat penuh dengan tiruan: draf pengingat lolos dari pipeline ke output, tanpa menulis data."""

import unittest

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.dtos.medicine_dtos import MedicineItemDTO, MedicineSearchOutput
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.application.use_cases.propose_reminder_draft import ProposeReminderDraftUseCase
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from tests.test_chat_suggested_actions import _FakeGeminiService, _FakeKnowledgeRepo, _FakeTriageRepo


class _FakeCatalog:
    """Pengganti SearchMedicinesUseCase: katalog kecil dengan tautan resmi BPOM."""

    def __init__(self, fail: bool = False):
        self.fail = fail
        self.queries = []

    async def execute(self, inp):
        self.queries.append(inp.query)
        if self.fail:
            raise ThirdPartyServiceError("cekbpom", "timeout")
        items = []
        if inp.query == "paracetamol":
            items.append(
                MedicineItemDTO(
                    id=None, generic_name="Paracetamol", brand_names=["Sanmol"], drug_class="", indication="",
                    standard_dosage="", warnings=None, can_purchase_online=False, online_search_query=None,
                    is_prescription_required=False,
                    source_url="https://cekbpom.pom.go.id/produk/EREG10019512600019/05/detail",
                )
            )
        return MedicineSearchOutput(query=inp.query, total_found=len(items), items=items)


class _FakeNoReminderGemini(_FakeGeminiService):
    def generate_clinical_response(self, user_message, context_chunks, history):
        return "Istirahat cukup dan minum air putih [R1]."


class TestReminderDraftPipeline(unittest.IsolatedAsyncioTestCase):
    def _use_case(self, catalog, gemini=None):
        triage_repo = _FakeTriageRepo()
        return ConductClinicalChatUseCase(
            triage_use_case=EvaluateTriageUseCase(triage_repo),
            knowledge_repo=_FakeKnowledgeRepo(),
            triage_repo=triage_repo,
            gemini_service=gemini or _FakeNoReminderGemini(),
            reminder_drafts=ProposeReminderDraftUseCase(catalog),
        )

    async def test_reminder_request_yields_verified_draft_in_output_and_steps(self):
        catalog = _FakeCatalog()
        uc = self._use_case(catalog)
        steps, final = [], None
        async for event in uc.execute_stream(
            ClinicalChatInput(user_id="u1", message="Ingatkan saya minum paracetamol jam 3 sore", duration_days=None, pain_scale=None)
        ):
            if event["type"] == "step":
                steps.append(event)
            if event["type"] == "final":
                final = event["output"]
        self.assertIsNotNone(final)
        self.assertEqual(len(final.reminder_drafts), 1)
        draft = final.reminder_drafts[0]
        self.assertEqual(draft.name, "paracetamol")
        self.assertEqual(draft.matched_name, "Paracetamol")
        self.assertEqual(draft.times, ["15:00"])
        self.assertEqual(draft.missing, [])
        self.assertTrue(draft.bpom_ref)
        self.assertNotIn("dose", str(draft).lower())
        self.assertIn("reminder_draft", [getattr(event.get("step"), "id", None) for event in steps])
        self.assertEqual(catalog.queries, ["paracetamol"])

    async def test_ordinary_message_creates_no_draft_and_no_catalog_call(self):
        catalog = _FakeCatalog()
        out = await self._use_case(catalog).execute(
            ClinicalChatInput(user_id="u1", message="Apa penyebab sakit kepala ringan?", duration_days=None, pain_scale=None)
        )
        self.assertEqual(out.reminder_drafts, [])
        self.assertEqual(catalog.queries, [])

    async def test_catalog_outage_keeps_the_reply_and_marks_draft_missing(self):
        out = await self._use_case(_FakeCatalog(fail=True)).execute(
            ClinicalChatInput(user_id="u1", message="ingatkan saya minum paracetamol jam 8 pagi", duration_days=None, pain_scale=None)
        )
        self.assertTrue(out.reply)
        self.assertEqual(out.reminder_drafts[0].missing, ["catalog_unavailable"])
        self.assertFalse(out.reminder_drafts[0].bpom_ref)
