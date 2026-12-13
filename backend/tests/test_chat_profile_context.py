"""Chat AI memakai profil (opt-in) dan tidak menanyakan ulang fakta yang sudah diketahui."""

import unittest
from dataclasses import dataclass, field
from typing import List, Optional

from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.use_cases.chat_profile_loader import (
    PROFILE_EMPTY, PROFILE_SKIPPED, PROFILE_UNAVAILABLE, PROFILE_USED, load_chat_profile_context,
)
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.domain.services.chat_profile_context import build_chat_profile_context, derive_profile_known_keys
from app.infrastructure.ai.gemini_prompts import format_clinical_context_block
from tests.test_chat_suggested_actions import _FakeKnowledgeRepo, _FakeTriageRepo


@dataclass
class _Profile:
    birth_date: Optional[str] = "1990-01-01"
    gender: Optional[str] = "female"
    allergies: List[str] = field(default_factory=list)
    chronic_conditions: List[str] = field(default_factory=list)
    regular_medications: List[str] = field(default_factory=list)
    medical_profile_updated_at: Optional[str] = None
    full_name: str = "Rahasia Nama"
    nik: str = "3201234567890001"


class _ProfileRepo:
    def __init__(self, profile=None, fail=False):
        self._profile, self._fail = profile, fail

    async def get_medical_profile(self, user_id):
        if self._fail:
            raise RuntimeError("db down")
        return self._profile


class _Ai:
    prompts: list = []

    def generate_embedding(self, text):
        return [0.1]

    def generate_clinical_response(self, user_message, context_chunks, history, screening_context=None, clinical_context=None):
        self.prompts.append(clinical_context)
        return (
            "Ringkasan [R1].\n[FOLLOW_UP_JSON]\n"
            '[{"id":"allergy","question":"Apakah Anda punya alergi obat?","options":["Tidak","Ya"]},'
            '{"id":"meds","question":"Apakah Anda sedang minum obat?","options":["Tidak","Ya"]},'
            '{"id":"gejala","question":"Apakah ada ruam di kulit?","options":["Tidak","Ya"]}]\n[/FOLLOW_UP_JSON]'
        )


class ProfileKnownKeysTest(unittest.TestCase):
    def test_filled_lists_mark_facts_known(self):
        keys = derive_profile_known_keys(_Profile(allergies=["Penisilin"], regular_medications=["Metformin"]))
        self.assertEqual(keys, frozenset({"allergy", "medication"}))

    def test_never_filled_profile_is_not_treated_as_answer(self):
        self.assertEqual(derive_profile_known_keys(_Profile()), frozenset())

    def test_saved_profile_with_empty_lists_means_none_reported(self):
        keys = derive_profile_known_keys(_Profile(medical_profile_updated_at="2026-01-01"))
        self.assertEqual(keys, frozenset({"allergy", "medication", "comorbidity"}))

    def test_male_makes_pregnancy_question_irrelevant(self):
        self.assertIn("pregnancy", derive_profile_known_keys(_Profile(gender="male")))

    def test_text_never_contains_identity(self):
        ctx = build_chat_profile_context(_Profile(allergies=["Penisilin"]))
        self.assertIn("Penisilin", ctx.text)
        self.assertNotIn("Rahasia", ctx.text)
        self.assertNotIn("3201", ctx.text)


class ProfileLoaderTest(unittest.IsolatedAsyncioTestCase):
    async def test_states(self):
        profile = _Profile(allergies=["x"])
        self.assertEqual((await load_chat_profile_context(_ProfileRepo(profile), "u", False))[1], PROFILE_SKIPPED)
        self.assertEqual((await load_chat_profile_context(None, "u", True))[1], PROFILE_UNAVAILABLE)
        self.assertEqual((await load_chat_profile_context(_ProfileRepo(fail=True), "u", True))[1], PROFILE_UNAVAILABLE)
        self.assertEqual((await load_chat_profile_context(_ProfileRepo(profile), "u", True))[1], PROFILE_USED)
        empty = _Profile(birth_date=None, gender=None)
        self.assertEqual((await load_chat_profile_context(_ProfileRepo(empty), "u", True))[1], PROFILE_EMPTY)


class ChatUsesProfileTest(unittest.IsolatedAsyncioTestCase):
    def _use_case(self, profile_repo):
        repo = _FakeTriageRepo()
        ai = _Ai()
        ai.prompts = []
        self.ai = ai
        return ConductClinicalChatUseCase(
            triage_use_case=EvaluateTriageUseCase(repo),
            knowledge_repo=_FakeKnowledgeRepo(),
            triage_repo=repo,
            gemini_service=ai,
            profile_repository=profile_repo,
        )

    async def test_profile_facts_are_not_asked_again_and_step_explains_why(self):
        profile = _Profile(allergies=["Penisilin"], regular_medications=["Metformin"])
        uc = self._use_case(_ProfileRepo(profile))
        out = await uc.execute(ClinicalChatInput(user_id="u", message="Saya demam sejak kemarin", duration_days=1, include_profile=True))
        ids = [q.id for q in out.follow_up_questions]
        self.assertNotIn("allergy", ids)
        self.assertNotIn("meds", ids)
        self.assertIn("gejala", ids)
        steps = {s.id: s for s in out.thinking_steps}
        self.assertIn("alergi", steps["profile"].detail)
        self.assertIn("profil Anda", steps["clarification"].detail)
        self.assertIn("Penisilin", self.ai.prompts[0]["patient_profile"])

    async def test_without_opt_in_profile_is_not_loaded_or_used(self):
        profile = _Profile(allergies=["Penisilin"])
        uc = self._use_case(_ProfileRepo(profile))
        out = await uc.execute(ClinicalChatInput(user_id="u", message="Saya demam sejak kemarin", duration_days=1))
        self.assertIn("allergy", [q.id for q in out.follow_up_questions])
        self.assertNotIn("profile", [s.id for s in out.thinking_steps])
        self.assertNotIn("patient_profile", self.ai.prompts[0])

    async def test_profile_failure_does_not_break_chat(self):
        uc = self._use_case(_ProfileRepo(fail=True))
        out = await uc.execute(ClinicalChatInput(user_id="u", message="Saya demam", duration_days=1, include_profile=True))
        steps = {s.id: s for s in out.thinking_steps}
        self.assertIn("tanpa profil", steps["profile"].detail)
        self.assertIn("allergy", [q.id for q in out.follow_up_questions])

    async def test_interview_fact_attributed_in_step(self):
        from app.application.dtos.chat_dtos import ScreeningAnsweredFactDTO, ScreeningContextDTO
        ctx = ScreeningContextDTO(
            module_id="m", module_title="Skrining", risk_level="sedang", score=3, summary_highlight="x",
            recommended_scan_tab=None, known_duration_days=2, known_pain_scale=None, red_flags=[], triggered_rules=[],
            answered_facts=[ScreeningAnsweredFactDTO(question_id="q", answer_summary="Alergi obat: tidak", label="Alergi")],
            context_type="screening", scans=[],
        )
        uc = self._use_case(None)
        out = await uc.execute(ClinicalChatInput(user_id="u", message="Saya demam", screening_context=ctx))
        self.assertNotIn("allergy", [q.id for q in out.follow_up_questions])
        detail = {s.id: s for s in out.thinking_steps}["clarification"].detail
        self.assertIn("wawancara/skrining", detail)


class PromptBlockTest(unittest.TestCase):
    def test_profile_block_present_only_with_profile(self):
        self.assertIn("PROFIL MEDIS PASIEN", format_clinical_context_block({"patient_profile": "Alergi: x"}))
        self.assertNotIn("PROFIL MEDIS PASIEN", format_clinical_context_block({"mode": "standard", "known_facts": ["a"]}))
