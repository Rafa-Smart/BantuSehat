"""Pencocokan nama obat ke katalog BPOM untuk draf pengingat: ejaan, produk tunggal, dan ketelitian."""

import unittest

from app.application.dtos.medicine_dtos import MedicineItemDTO, MedicineSearchInput, MedicineSearchOutput
from app.application.use_cases.propose_reminder_draft import ProposeReminderDraftUseCase
from app.domain.services.reminder_draft_rules import catalog_search_term


def _item(generic: str, ref: str, brands=()):
    return MedicineItemDTO(
        id=None, generic_name=generic, brand_names=list(brands), drug_class="", indication="",
        standard_dosage="", warnings=None, can_purchase_online=False, online_search_query=None,
        is_prescription_required=False,
        source_url=f"https://cekbpom.pom.go.id/produk/{ref}/05/detail",
    )


CATALOG = {
    "amoxicillin": [
        _item("Amoxicillin Trihydrate Kombinasi-Potassium Clavulanate With Microcrystalline Cellulose", "EREG1720940112600015", ["Co-Amoxiclav"]),
        _item("Amoxicillin Trihydrate", "EREG17198312600006", ["Xiltrop"]),
    ],
    "omeprazole": [_item("Kombinasi-Esomeprazole Sodium Sterile Lyophilized", "EREG10030012600001")],
}


class _FakeSearch:
    def __init__(self):
        self.queries = []

    async def execute(self, inp: MedicineSearchInput):
        self.queries.append(inp.query)
        items = CATALOG.get(inp.query, [])
        return MedicineSearchOutput(query=inp.query, total_found=len(items), items=list(items))


class TestCatalogMatching(unittest.IsolatedAsyncioTestCase):
    async def _draft(self, name: str):
        search = _FakeSearch()
        drafts = await ProposeReminderDraftUseCase(search).execute(f"ingatkan saya minum {name} jam 8 pagi")
        return drafts[0], search

    def test_indonesian_spelling_is_searched_as_inn(self):
        self.assertEqual(catalog_search_term("Amoksisilin"), "amoxicillin")
        self.assertEqual(catalog_search_term("ibuprofen"), "ibuprofen")

    async def test_indonesian_name_matches_single_ingredient_product_not_combination(self):
        draft, search = await self._draft("amoksisilin")
        self.assertEqual(search.queries, ["amoxicillin"])
        self.assertEqual(draft.matched_name, "Amoxicillin Trihydrate")
        self.assertTrue(draft.bpom_ref)
        self.assertEqual(draft.missing, [])

    async def test_word_contained_in_another_ingredient_is_not_a_match(self):
        draft, _ = await self._draft("omeprazol")
        self.assertIsNone(draft.bpom_ref)
        self.assertIn("medicine_not_in_catalog", draft.missing)
