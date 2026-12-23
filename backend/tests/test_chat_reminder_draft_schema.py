import unittest

from app.application.dtos.chat_dtos import ClinicalChatOutput
from app.domain.entities.triage import TriageUrgency
from app.domain.entities.reminder_draft import ReminderDraft
from app.presentation.api.v1.schemas.chat_schemas import ChatResponse, ChatHistoryResponse



class ReminderDraftSchemaTests(unittest.TestCase):
    def test_response_carries_drafts_with_verified_flag(self):
        output = ClinicalChatOutput(
            consultation_id=None,
            reply="Baik.",
            urgency=TriageUrgency.GREEN,
            is_emergency=False,
            emergency_instruction=None,
            citations=[],
            reminder_drafts=[
                ReminderDraft(name="paracetamol", matched_name="Paracetamol",
                              bpom_ref="EREG1.05", times=["15:00"], missing=[]),
                ReminderDraft(name="zatxyz", missing=["medicine_not_in_catalog", "times"]),
            ],
        )
        body = ChatResponse.from_output(output).model_dump()
        self.assertEqual(body["reminder_drafts"][0]["verified"], True)
        self.assertEqual(body["reminder_drafts"][0]["bpom_ref"], "EREG1.05")
        self.assertEqual(body["reminder_drafts"][1]["verified"], False)
        self.assertNotIn("dosage", str(body["reminder_drafts"]))

    def test_response_without_drafts_is_empty_list(self):
        output = ClinicalChatOutput(
            consultation_id=None, reply="x", urgency=TriageUrgency.GREEN, is_emergency=False,
            emergency_instruction=None, citations=[],
        )
        self.assertEqual(ChatResponse.from_output(output).reminder_drafts, [])

    def test_history_restores_only_well_formed_drafts(self):
        from app.presentation.api.v1.schemas.chat_schemas import ReminderDraftSchema

        valid = ReminderDraftSchema.model_validate({"name": "a", "times": ["08:00"], "verified": False})
        self.assertEqual(valid.times, ["08:00"])
        with self.assertRaises(ValueError):
            ReminderDraftSchema.model_validate({"times": ["08:00"]})


if __name__ == "__main__":
    unittest.main()
