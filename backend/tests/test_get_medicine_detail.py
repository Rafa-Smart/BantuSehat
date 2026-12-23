import asyncio
import unittest

from app.application.use_cases.get_medicine_detail import GetMedicineDetailUseCase
from app.domain.entities.medicine import DrugClass, Medicine


def med(nie="GKL2613329309A1", cls=DrugClass.KERAS):
    return Medicine(id=None, generic_name="Tramadol", brand_names=["Tramal"], drug_class=cls,
                    indication="", standard_dosage="", contraindications=None, warnings="w",
                    online_search_query=None, is_prescription_required=cls is DrugClass.KERAS,
                    bpom_registration_number=nie, source_url="https://cekbpom.pom.go.id/produk/x/05/detail",
                    verified_at="2026-12-21T00:00:00+00:00", registration_expires_at="2031-01-01")


class FakeProvider:
    def __init__(self, result):
        self.result, self.refs = result, []

    async def get_medicine(self, ref):
        self.refs.append(ref)
        return self.result


class GetMedicineDetailTests(unittest.TestCase):
    def test_maps_registration_and_never_sells_keras_online(self):
        out = asyncio.run(GetMedicineDetailUseCase(FakeProvider(med())).execute(" EREG1.05 "))
        self.assertEqual(out.bpom_registration_number, "GKL2613329309A1")
        self.assertEqual(out.drug_class, "Keras")
        self.assertTrue(out.is_prescription_required)
        self.assertFalse(out.can_purchase_online)
        self.assertEqual(out.standard_dosage, "", "dosis tidak boleh dibuat dari data registrasi")

    def test_unknown_product_returns_none(self):
        self.assertIsNone(asyncio.run(GetMedicineDetailUseCase(FakeProvider(None)).execute("EREG1.05")))

    def test_ref_is_trimmed_before_lookup(self):
        provider = FakeProvider(None)
        asyncio.run(GetMedicineDetailUseCase(provider).execute("  EREG1.05 "))
        self.assertEqual(provider.refs, ["EREG1.05"])


if __name__ == "__main__":
    unittest.main()
