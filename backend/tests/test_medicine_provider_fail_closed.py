import contextlib
import io
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch
import sys

from fastapi import HTTPException

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.database.supabase_medicine_repository import (
    SupabaseMedicineRepository,
)
from app.application.dtos.medicine_dtos import MedicineItemDTO, MedicineSearchOutput
from app.presentation.api.v1.routers.pharmacy_router import search_medicines

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import seed_medicines


def valid_seed_medicine(**overrides):
    now = datetime.now(timezone.utc)
    item = {
        "generic_name": "Parasetamol 500 mg", "brand_names": [], "drug_class": "Bebas",
        "indication": "Nyeri ringan", "standard_dosage": "Sesuai label yang disetujui",
        "contraindications": None, "warnings": "Ikuti label", "online_search_query": "parasetamol",
        "is_prescription_required": False, "bpom_registration_number": "DBL1234567890A1",
        "source_url": "https://cekbpom.pom.go.id/product/123",
        "clinical_source_url": "https://pionas.pom.go.id/monografi/parasetamol",
        "verified_at": now.isoformat(),
        "registration_expires_at": (now + timedelta(days=365)).date().isoformat(),
        "is_verified": True,
    }
    item.update(overrides)
    return item


class MedicineProviderFailClosedTests(unittest.IsolatedAsyncioTestCase):
    def test_fresh_and_upgrade_schemas_index_verified_recent_medicine_rows(self):
        root = Path(__file__).resolve().parents[2]
        setup_sql = (root / "scripts/setup_supabase_db.sql").read_text()
        migration_sql = (root / "scripts/migration_verified_data_and_embedding_model.sql").read_text()
        for sql in (setup_sql, migration_sql):
            self.assertIn("idx_medicines_verified_recent", sql)
            self.assertIn("where is_verified is true", sql.lower())
            self.assertIn("registration_expires_at", sql)
            self.assertIn("registration_expires_at > current_date", sql)

    def test_medicine_registration_unique_key_is_present_in_schema_and_upgrade(self):
        setup_sql = (ROOT / "scripts/setup_supabase_db.sql").read_text().lower()
        migration_sql = (ROOT / "scripts/migration_unique_medicine_registration.sql").read_text().lower()
        for sql in (setup_sql, migration_sql):
            self.assertIn("idx_medicines_bpom_registration_unique", sql)
            self.assertIn("unique index", sql)
        self.assertIn("group by btrim(bpom_registration_number)", migration_sql)
        self.assertIn("having count(*) > 1", migration_sql)
        self.assertIn("raise exception", migration_sql)

    def test_medicine_seed_upserts_by_bpom_registration_number(self):
        response = MagicMock()
        response.getcode.return_value = 204
        response.__enter__.return_value = response
        with patch("seed_medicines.urllib.request.urlopen", return_value=response) as urlopen:
            ok, status_code, message = seed_medicines.upsert_to_supabase(
                [{"bpom_registration_number": "DBL1234567890A1"}],
                "https://project.supabase.co/",
                "service-role",
            )
        self.assertTrue(ok)
        self.assertEqual(status_code, 204)
        self.assertEqual(message, "")
        self.assertTrue(urlopen.call_args.args[0].full_url.endswith(
            "medicines?on_conflict=bpom_registration_number"
        ))

    def test_medicine_seed_rejects_empty_or_duplicate_registration_dataset(self):
        for dataset in (
            [],
            [valid_seed_medicine(), valid_seed_medicine(bpom_registration_number=" DBL1234567890A1 ")],
        ):
            with self.subTest(dataset=dataset), self.assertRaises(ValueError):
                seed_medicines.validate_medicine_dataset(dataset)

    def test_medicine_seed_requires_strict_verified_boolean_and_current_provenance(self):
        seed_medicines.validate_medicine_dataset([valid_seed_medicine()])
        for overrides in (
            {"is_verified": "true"},
            {"is_verified": "false"},
            {"verified_at": datetime.now(timezone.utc).replace(tzinfo=None).isoformat()},
            {"source_url": "https://cekbpom.pom.go.id"},
            {"clinical_source_url": "https://pionas.pom.go.id"},
            {"is_prescription_required": "false"},
        ):
            with self.subTest(overrides=overrides), self.assertRaises(ValueError):
                seed_medicines.validate_medicine_dataset([valid_seed_medicine(**overrides)])

    def test_medicine_seed_validates_server_credentials_before_embedding(self):
        with self.assertRaises(ValueError):
            seed_medicines.validate_runtime_credentials(
                "https://project.supabase.co", "sb_publishable_public", "gemini-key"
            )
        with self.assertRaises(ValueError):
            seed_medicines.validate_runtime_credentials(
                "https://attacker.example", "sb_secret_server", "gemini-key"
            )
        seed_medicines.validate_runtime_credentials(
            "https://project.supabase.co", "sb_secret_server", "gemini-key"
        )

    def test_medicine_seed_reports_partial_batch_failure(self):
        records = [{"id": index} for index in range(3)]
        output = io.StringIO()
        with patch("seed_medicines.upsert_to_supabase", side_effect=[
            (True, 201, ""),
            (False, 503, "private provider response"),
        ]) as upsert, contextlib.redirect_stdout(output):
            uploaded, failed = seed_medicines.upload_batches(
                records, "https://project.supabase.co", "service-role", batch_size=2
            )
        self.assertEqual(uploaded, 2)
        self.assertTrue(failed)
        self.assertEqual(upsert.call_count, 2)
        self.assertNotIn("private provider response", output.getvalue())

    def test_bpom_registration_is_not_exposed_as_clinical_dosing_evidence(self):
        repo = SupabaseMedicineRepository(SimpleNamespace(is_configured=True))
        row = {
            "id": 7,
            "generic_name": "Contoh",
            "brand_names": ["Contoh"],
            "drug_class": "Bebas",
            "is_prescription_required": False,
            "is_verified": True,
            "bpom_registration_number": "DBL1234567890A1",
            "source_url": "https://cekbpom.pom.go.id/product/123",
            "clinical_source_url": "https://pionas.pom.go.id/monografi/contoh",
            "verified_at": datetime.now(timezone.utc).isoformat(),
            "registration_expires_at": (datetime.now(timezone.utc) + timedelta(days=120)).date().isoformat(),
            "indication": "Dosis/indikasi dari kolom database yang belum divalidasi",
            "standard_dosage": "1 tablet tiga kali sehari",
            "contraindications": "data tidak diverifikasi",
            "warnings": "data tidak diverifikasi",
        }

        medicine = repo._map_row_to_entity(row)

        self.assertIsNotNone(medicine)
        self.assertEqual(medicine.indication, "")
        self.assertEqual(medicine.standard_dosage, "")
        self.assertIsNone(medicine.contraindications)
        self.assertIn("registrasi produk", medicine.warnings)

    def test_rejects_bpom_root_and_credential_confusion_urls(self):
        repo = SupabaseMedicineRepository(SimpleNamespace(is_configured=True))
        base = {
            "id": 7,
            "generic_name": "Contoh",
            "brand_names": [],
            "drug_class": "Bebas",
            "is_prescription_required": False,
            "is_verified": True,
            "bpom_registration_number": "DBL1234567890A1",
            "clinical_source_url": "https://pionas.pom.go.id/monografi/contoh",
            "verified_at": datetime.now(timezone.utc).isoformat(),
            "registration_expires_at": (datetime.now(timezone.utc) + timedelta(days=120)).date().isoformat(),
        }
        for url in (
            "https://cekbpom.pom.go.id",
            "https://user@cekbpom.pom.go.id/product/123",
            "https://cekbpom.pom.go.id:444/product/123",
            "https://cekbpom.pom.go.id:bad/product/123",
        ):
            with self.subTest(url=url):
                self.assertIsNone(repo._map_row_to_entity({**base, "source_url": url}))

    def test_rejects_truthy_verification_flags_and_malformed_brand_data(self):
        repo = SupabaseMedicineRepository(SimpleNamespace(is_configured=True))
        base = {
            "id": 7,
            "generic_name": "Contoh",
            "brand_names": ["Contoh Merek"],
            "drug_class": "Bebas",
            "is_prescription_required": False,
            "is_verified": True,
            "bpom_registration_number": "DBL1234567890A1",
            "source_url": "https://cekbpom.pom.go.id/product/123",
            "clinical_source_url": "https://pionas.pom.go.id/monografi/contoh",
            "verified_at": datetime.now(timezone.utc).isoformat(),
            "registration_expires_at": (datetime.now(timezone.utc) + timedelta(days=120)).date().isoformat(),
        }
        self.assertIsNone(repo._map_row_to_entity({**base, "is_verified": 1}))
        self.assertIsNone(repo._map_row_to_entity({**base, "brand_names": [None]}))
        self.assertIsNone(repo._map_row_to_entity({**base, "id": None}))
        self.assertIsNone(repo._map_row_to_entity({
            **base,
            "verified_at": (datetime.now(timezone.utc) - timedelta(days=90, seconds=1)).isoformat(),
        }))
        self.assertIsNone(repo._map_row_to_entity({
            **base,
            "registration_expires_at": datetime.now(timezone.utc).date().isoformat(),
        }))
        self.assertIsNone(repo._map_row_to_entity({
            **base,
            "registration_expires_at": None,
        }))
        self.assertIsNone(repo._map_row_to_entity({
            **base,
            "clinical_source_url": "https://user@pionas.pom.go.id/monografi/contoh",
        }))
        self.assertIsNone(repo._map_row_to_entity(None))

    async def test_search_filters_verified_recent_rows_before_database_limit(self):
        verified = {
            "id": 7,
            "generic_name": "Parasetamol",
            "brand_names": ["Sanmol"],
            "drug_class": "Bebas",
            "is_prescription_required": False,
            "is_verified": True,
            "bpom_registration_number": "DBL1234567890A1",
            "source_url": "https://cekbpom.pom.go.id/product/123",
            "clinical_source_url": "https://pionas.pom.go.id/monografi/parasetamol",
            "verified_at": datetime.now(timezone.utc).isoformat(),
            "registration_expires_at": (datetime.now(timezone.utc) + timedelta(days=120)).date().isoformat(),
        }
        client = SimpleNamespace(is_configured=True, get=AsyncMock(return_value=[
            {**verified, "id": 1, "is_verified": False},
            {**verified, "id": 2, "verified_at": "2020-01-01T00:00:00+00:00"},
            verified,
        ]))
        medicines = await SupabaseMedicineRepository(client).search_by_keyword("parasetamol", limit=1)

        self.assertEqual([medicine.id for medicine in medicines], [7])
        params = client.get.await_args.kwargs["params"]
        self.assertEqual(params["is_verified"], "is.true")
        self.assertTrue(params["verified_at"].startswith("gte."))
        self.assertTrue(params["registration_expires_at"].startswith("gt."))
        self.assertEqual(params["limit"], "3")
        self.assertEqual(params["fts_doc"], "wfts(simple).parasetamol")

    async def test_search_does_not_report_malformed_verified_rows_as_no_matches(self):
        valid = {
            "id": 7,
            "generic_name": "Parasetamol",
            "brand_names": [],
            "drug_class": "Bebas",
            "is_prescription_required": False,
            "is_verified": True,
            "bpom_registration_number": "DBL1234567890A1",
            "source_url": "https://cekbpom.pom.go.id/product/123",
            "clinical_source_url": "https://pionas.pom.go.id/monografi/parasetamol",
            "verified_at": datetime.now(timezone.utc).isoformat(),
            "registration_expires_at": (datetime.now(timezone.utc) + timedelta(days=120)).date().isoformat(),
        }
        malformed = {**valid, "id": 8, "source_url": "https://example.invalid/product/8"}
        client = SimpleNamespace(is_configured=True, get=AsyncMock(return_value=[malformed]))

        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseMedicineRepository(client).search_by_keyword("parasetamol")

    async def test_category_does_not_silently_drop_malformed_verified_rows(self):
        client = SimpleNamespace(is_configured=True, get=AsyncMock(return_value=[{
            "id": 8,
            "generic_name": "Obat tidak tervalidasi",
            "brand_names": [],
            "drug_class": "Bebas",
            "is_prescription_required": False,
            "is_verified": True,
            "bpom_registration_number": "",
            "source_url": "https://example.invalid/product/8",
            "clinical_source_url": "https://pionas.pom.go.id/monografi/obat",
            "verified_at": datetime.now(timezone.utc).isoformat(),
            "registration_expires_at": (datetime.now(timezone.utc) + timedelta(days=120)).date().isoformat(),
        }]))

        with self.assertRaises(ThirdPartyServiceError):
            await SupabaseMedicineRepository(client).get_by_category("Bebas")

    async def test_unconfigured_catalog_is_not_reported_as_empty(self):
        repo = SupabaseMedicineRepository(SimpleNamespace(is_configured=False))

        with self.assertRaises(ThirdPartyServiceError):
            await repo.search_by_keyword("parasetamol")

    async def test_search_outage_is_not_reported_as_no_matches(self):
        client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(side_effect=TimeoutError("private connection detail")),
        )
        repo = SupabaseMedicineRepository(client)

        with self.assertRaises(ThirdPartyServiceError) as raised:
            await repo.search_by_keyword("parasetamol")

        self.assertNotIn("private connection detail", str(raised.exception))

    async def test_detail_and_category_outages_are_translated(self):
        client = SimpleNamespace(
            is_configured=True,
            get=AsyncMock(side_effect=TimeoutError("private connection detail")),
        )
        repo = SupabaseMedicineRepository(client)

        with self.assertRaises(ThirdPartyServiceError):
            await repo.get_by_id(1)
        with self.assertRaises(ThirdPartyServiceError):
            await repo.get_by_category("Bebas")

    async def test_pharmacy_search_returns_service_unavailable_on_catalog_outage(self):
        use_case = SimpleNamespace(
            execute=AsyncMock(side_effect=ThirdPartyServiceError("private detail")),
        )

        with self.assertRaises(HTTPException) as raised:
            await search_medicines(
                q="parasetamol",
                limit=10,
                drug_class=None,
                use_case=use_case,
            )

        self.assertEqual(raised.exception.status_code, 503)
        self.assertNotIn("private detail", str(raised.exception.detail))

    async def test_pharmacy_search_preserves_provenance_required_by_mobile(self):
        verified_at = datetime.now(timezone.utc).isoformat()
        item = MedicineItemDTO(
            id=7,
            generic_name="Parasetamol",
            brand_names=["Sanmol"],
            drug_class="Bebas",
            indication="",
            standard_dosage="",
            warnings="Data registrasi saja.",
            can_purchase_online=False,
            online_search_query=None,
            is_prescription_required=False,
            bpom_registration_number="DBL1234567890A1",
            source_url="https://cekbpom.pom.go.id/product/123",
            verified_at=verified_at,
            registration_expires_at=(datetime.now(timezone.utc) + timedelta(days=120)).date().isoformat(),
        )
        use_case = SimpleNamespace(
            execute=AsyncMock(return_value=MedicineSearchOutput("parasetamol", 1, [item]))
        )

        response = await search_medicines(
            q="parasetamol", limit=10, drug_class=None, use_case=use_case
        )

        payload = response.model_dump()
        self.assertEqual(payload["items"][0]["bpom_registration_number"], item.bpom_registration_number)
        self.assertEqual(payload["items"][0]["source_url"], item.source_url)
        self.assertEqual(payload["items"][0]["verified_at"], verified_at)
        self.assertEqual(
            payload["items"][0]["registration_expires_at"],
            item.registration_expires_at,
        )

    async def test_empty_query_browses_live_bpom_catalog_not_the_database(self):
        from app.application.dtos.medicine_dtos import MedicineSearchInput
        from app.application.use_cases.browse_common_medicines import BrowseCommonMedicinesUseCase
        from app.application.use_cases.search_medicines import SearchMedicinesUseCase
        from app.domain.entities.medicine import DrugClass, Medicine

        bpom_item = Medicine(
            id=None, generic_name="Paracetamol", brand_names=["Sanmol"], drug_class=DrugClass.BEBAS,
            indication="", standard_dosage="", contraindications=None, warnings="Data registrasi saja.",
            online_search_query=None, is_prescription_required=False,
            bpom_registration_number="DBL123", source_url="https://cekbpom.pom.go.id/product/1",
        )
        repo = SimpleNamespace(
            list_verified=AsyncMock(return_value=[]),
            get_by_category=AsyncMock(return_value=[]),
            search_by_keyword=AsyncMock(return_value=[]),
        )
        bpom = SimpleNamespace(search_medicines=AsyncMock(return_value=[bpom_item]))
        browse = BrowseCommonMedicinesUseCase(bpom, names=("paracetamol",))
        uc = SearchMedicinesUseCase(repo, external_client=bpom, browse=browse)

        res = await uc.execute(MedicineSearchInput(query="", limit=50))

        repo.list_verified.assert_not_awaited()
        self.assertEqual([i.generic_name for i in res.items], ["Paracetamol"])
        self.assertEqual(res.items[0].bpom_registration_number, "DBL123")

    async def test_search_medicines_merges_openfda_results_and_deduplicates(self):
        from app.application.dtos.medicine_dtos import MedicineSearchInput
        from app.application.use_cases.search_medicines import SearchMedicinesUseCase
        from app.domain.entities.medicine import DrugClass, Medicine

        local_med = Medicine(
            id=1,
            generic_name="Metformin HCl",
            brand_names=["Glucophage"],
            drug_class=DrugClass.KERAS,
            indication="",
            standard_dosage="",
            contraindications=None,
            warnings="BPOM",
            online_search_query=None,
            is_prescription_required=True,
            bpom_registration_number="DKL999",
            source_url="https://cekbpom.pom.go.id/product/99",
        )
        ext_dup = Medicine(
            id=None,
            generic_name="metformin hcl",
            brand_names=["Glucophage"],
            drug_class=DrugClass.KERAS,
            indication="Type 2 diabetes",
            standard_dosage="500 mg twice daily",
            contraindications=None,
            warnings="OpenFDA",
            online_search_query=None,
            is_prescription_required=True,
            source_url="https://open.fda.gov/apis/drug/label/",
        )
        ext_new = Medicine(
            id=None,
            generic_name="Sitagliptin And Metformin Hydrochloride",
            brand_names=["Janumet"],
            drug_class=DrugClass.KERAS,
            indication="Glycemic control",
            standard_dosage="1 tablet twice daily",
            contraindications=None,
            warnings="OpenFDA",
            online_search_query=None,
            is_prescription_required=True,
            source_url="https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=abc",
        )
        repo = SimpleNamespace(
            search_by_keyword=AsyncMock(return_value=[local_med]),
            list_verified=AsyncMock(return_value=[]),
            get_by_category=AsyncMock(return_value=[]),
        )
        ext = SimpleNamespace(search_medicines=AsyncMock(return_value=[ext_dup, ext_new]))
        uc = SearchMedicinesUseCase(repo, external_client=ext)

        res = await uc.execute(MedicineSearchInput(query="metformin", limit=10))

        self.assertEqual(res.total_found, 2)
        self.assertEqual(res.items[0].generic_name, "Metformin HCl")
        self.assertEqual(res.items[1].generic_name, "Sitagliptin And Metformin Hydrochloride")
        # External US label data is informational and not a BPOM-verified
        # patient-specific dosing instruction. The catalogue must fail closed.
        self.assertEqual(res.items[1].standard_dosage, "")
        self.assertEqual(
            res.items[1].source_url,
            "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=abc",
        )


if __name__ == "__main__":
    unittest.main()
