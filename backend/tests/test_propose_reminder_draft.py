import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock

from app.application.dtos.medicine_dtos import MedicineItemDTO, MedicineSearchOutput
from app.application.use_cases.propose_reminder_draft import ProposeReminderDraftUseCase
from app.core.errors import ThirdPartyServiceError


def item(name, source_url="https://cekbpom.pom.go.id/produk/EREG1/05/detail", brands=()):
    return MedicineItemDTO(
        id=None, generic_name=name, brand_names=list(brands), drug_class="Bebas", indication="",
        standard_dosage="", warnings=None, can_purchase_online=False, online_search_query=None,
        is_prescription_required=False, bpom_registration_number="DBL1", source_url=source_url,
    )


def search_returning(items_by_query):
    async def execute(inp):
        items = items_by_query.get(inp.query, [])
        return MedicineSearchOutput(query=inp.query, total_found=len(items), items=items)

    return SimpleNamespace(execute=AsyncMock(side_effect=execute))


class ProposeReminderDraftTests(unittest.TestCase):
    def run_use_case(self, search, message):
        return asyncio.run(ProposeReminderDraftUseCase(search).execute(message))

    def test_verified_draft_carries_catalog_ref_and_times(self):
        search = search_returning({"paracetamol": [item("Paracetamol")]})
        drafts = self.run_use_case(search, "buatkan pengingat obat paracetamol jam 3 sore")
        self.assertEqual(len(drafts), 1)
        draft = drafts[0]
        self.assertTrue(draft.verified)
        self.assertEqual(draft.bpom_ref, "EREG1.05")
        self.assertEqual(draft.matched_name, "Paracetamol")
        self.assertEqual(draft.times, ["15:00"])
        self.assertEqual(draft.missing, [])

    def test_name_not_in_catalog_is_kept_but_flagged(self):
        search = search_returning({})
        drafts = self.run_use_case(search, "pengingat obat zatxyz jam 7 pagi")
        self.assertFalse(drafts[0].verified)
        self.assertEqual(drafts[0].missing, ["medicine_not_in_catalog"])

    def test_item_without_official_link_is_not_verified(self):
        search = search_returning({"paracetamol": [item("Paracetamol", source_url="https://example.com/p")]})
        drafts = self.run_use_case(search, "pengingat obat paracetamol jam 7 pagi")
        self.assertFalse(drafts[0].verified)
        self.assertEqual(drafts[0].missing, ["medicine_not_in_catalog"])

    def test_missing_and_ambiguous_times_are_reported_not_guessed(self):
        search = search_returning({"paracetamol": [item("Paracetamol")]})
        no_time = self.run_use_case(search, "pengingat obat paracetamol")[0]
        self.assertEqual(no_time.times, [])
        self.assertIn("times", no_time.missing)
        ambiguous = self.run_use_case(search, "pengingat obat paracetamol jam 3")[0]
        self.assertEqual(ambiguous.times, [])
        self.assertIn("time_period", ambiguous.missing)

    def test_catalog_outage_marks_draft_without_failing_the_chat_turn(self):
        search = SimpleNamespace(execute=AsyncMock(side_effect=ThirdPartyServiceError("down")))
        drafts = self.run_use_case(search, "pengingat obat paracetamol jam 7 pagi")
        self.assertIn("catalog_unavailable", drafts[0].missing)
        self.assertFalse(drafts[0].verified)

    def test_no_reminder_request_returns_nothing_and_never_searches(self):
        search = search_returning({})
        self.assertEqual(self.run_use_case(search, "saya pusing sejak kemarin"), [])
        search.execute.assert_not_awaited()

    def test_drafts_never_contain_a_dosage_even_when_asked(self):
        search = search_returning({"paracetamol": [item("Paracetamol")]})
        draft = self.run_use_case(
            search, "pengingat obat paracetamol 1000 mg tiap 4 jam jam 7 pagi"
        )[0]
        self.assertNotIn("mg", " ".join([draft.name, *draft.missing]).lower())
        self.assertFalse(hasattr(draft, "dosage"))


if __name__ == "__main__":
    unittest.main()
