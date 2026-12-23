import asyncio
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock

from app.application.use_cases.browse_common_medicines import COMMON_GENERIC_NAMES, BrowseCommonMedicinesUseCase
from app.domain.entities.medicine import DrugClass, Medicine


def med(name, nie):
    return Medicine(id=None, generic_name=name, brand_names=[], drug_class=DrugClass.BEBAS, indication="",
                    standard_dosage="", contraindications=None, warnings="w", online_search_query=None,
                    is_prescription_required=False, bpom_registration_number=nie)


class BrowseCommonMedicinesTests(unittest.TestCase):
    def test_keeps_only_bpom_registered_products_and_removes_duplicates(self):
        provider = SimpleNamespace(search_medicines=AsyncMock(side_effect=[
            [med("Paracetamol", "DBL1"), med("Openfda Thing", None)],
            [med("Paracetamol Sirup", "DBL1"), med("Ibuprofen", "DTL2")],
        ]))
        out = asyncio.run(BrowseCommonMedicinesUseCase(provider, names=("a", "b")).execute(limit=10))
        self.assertEqual([m.bpom_registration_number for m in out], ["DTL2", "DBL1"])  # diurutkan per nama generik

    def test_limit_is_applied_after_merge(self):
        provider = SimpleNamespace(search_medicines=AsyncMock(return_value=[med("X", "DBL9")]))
        out = asyncio.run(BrowseCommonMedicinesUseCase(provider, names=("a",)).execute(limit=0))
        self.assertEqual(out, [])

    def test_default_names_are_unique_lowercase_and_bounded(self):
        self.assertEqual(len(COMMON_GENERIC_NAMES), len(set(COMMON_GENERIC_NAMES)))
        self.assertTrue(all(n == n.lower() and n.strip() for n in COMMON_GENERIC_NAMES))
        self.assertLessEqual(len(COMMON_GENERIC_NAMES), 15)


if __name__ == "__main__":
    unittest.main()
