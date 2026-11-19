import unittest
import contextlib
import io
import json
from pathlib import Path
import re
import sys
from unittest.mock import MagicMock, patch


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import seed_skin_guidelines
import seed_wound_guidelines
import seed_medical_knowledge
import seed_extended_knowledge
import seed_multisource_knowledge
import seed_lab_guidelines
import rag_seed_contract


class ClinicalRagReviewGateTests(unittest.TestCase):
    def test_fresh_schema_defaults_corpus_to_unreviewed_and_filters_rpc(self):
        sql = (ROOT / "scripts/setup_supabase_db.sql").read_text(encoding="utf-8")
        self.assertIn("clinical_review_status text not null default 'unreviewed'", sql)
        self.assertIn("clinical_review_notes text", sql)
        self.assertIn("and mk.clinical_review_status = 'approved'", sql)
        self.assertIn("using (clinical_review_status = 'approved')", sql)

    def test_upgrade_migration_gates_vector_and_existing_hybrid_retrieval(self):
        migration = (ROOT / "scripts/migration_clinical_knowledge_review_gate.sql").read_text(encoding="utf-8")
        self.assertIn("add column if not exists clinical_review_status text not null default 'unreviewed'", migration)
        self.assertGreaterEqual(migration.count("mk.clinical_review_status = 'approved'"), 3)
        self.assertIn("as restrictive for select to anon, authenticated", migration)
        self.assertIn("security definer\nset search_path = ''", migration)

    def test_newer_typhoid_guideline_revokes_prior_approval_without_deleting_audit_rows(self):
        migration = (ROOT / "scripts/migration_revoke_stale_typhoid_guidance.sql").read_text(
            encoding="utf-8"
        )
        self.assertIn("where icd_10_code = 'A01.0'", migration)
        self.assertIn("source_title ilike '%HK.01.07/MENKES/1186/2022%'", migration)
        self.assertIn("clinical_review_status = 'unreviewed'", migration)
        self.assertIn("clinical_reviewed_at = null", migration)
        self.assertNotIn("delete from", migration.lower())

    def test_unverified_skin_wound_chunks_cannot_keep_or_gain_approval_from_seeds(self):
        migration = (ROOT / "scripts/migration_revoke_unverified_skin_wound_guidance.sql").read_text(
            encoding="utf-8"
        )
        self.assertEqual(len(re.findall(r"'[0-9a-f]{64}'", migration)), 10)
        migration_hashes = set(re.findall(r"'([0-9a-f]{64})'", migration))
        seed_hashes = {
            seed_module.compute_hash(item["content"])
            for seed_module in (seed_skin_guidelines, seed_wound_guidelines)
            for item in (
                seed_module.SKIN_KNOWLEDGE_CHUNKS
                if seed_module is seed_skin_guidelines
                else seed_module.WOUND_KNOWLEDGE_CHUNKS
            )
        }
        self.assertEqual(migration_hashes, seed_hashes)
        self.assertIn("clinical_review_status = 'unreviewed'", migration)
        self.assertIn("and clinical_review_status = 'approved'", migration)
        self.assertIn("clinical_review_notes = null", migration)
        self.assertNotIn("delete from", migration.lower())
        for script_name in ("seed_skin_guidelines.py", "seed_wound_guidelines.py"):
            script = (ROOT / "scripts" / script_name).read_text(encoding="utf-8")
            self.assertIn('"clinical_review_status": "unreviewed"', script)
            self.assertIn("secret_key_from_env(env)", script)
            self.assertNotIn('env.get("SUPABASE_ANON_KEY", "")', script)
            self.assertIn("?on_conflict=content_hash", script)

    def test_seed_scripts_do_not_claim_unverified_public_domain_rights(self):
        script_names = (
            "seed_medical_knowledge.py",
            "seed_extended_knowledge.py",
            "seed_multisource_knowledge.py",
            "seed_lab_guidelines.py",
            "seed_skin_guidelines.py",
            "seed_wound_guidelines.py",
        )
        for script_name in script_names:
            with self.subTest(script=script_name):
                script = (ROOT / "scripts" / script_name).read_text(encoding="utf-8")
                self.assertIn('"license": "Unverified; confirm source terms before use"', script)
                self.assertNotIn('"license": "Public Domain', script)
        migration = (ROOT / "scripts/migration_unverified_knowledge_licenses.sql").read_text(
            encoding="utf-8"
        )
        self.assertIn("alter column license set default", migration)
        self.assertIn("set license = 'Unverified; confirm source terms before use'", migration)
        self.assertNotIn("clinical_review_status", migration)

    def test_medical_seed_validates_manifest_before_provider_calls(self):
        chunks = json.loads((ROOT / "data/seed_medical_knowledge.json").read_text())
        seed_medical_knowledge.validate_knowledge_dataset(chunks)
        invalid = {**chunks[0], "source_url": "https://kemkes.go.id.evil.example/record"}
        with self.assertRaises(ValueError):
            seed_medical_knowledge.validate_knowledge_dataset([invalid])
        duplicate = [chunks[0], {**chunks[1], "content_chunk": chunks[0]["content_chunk"]}]
        with self.assertRaises(ValueError):
            seed_medical_knowledge.validate_knowledge_dataset(duplicate)
        with self.assertRaises(ValueError):
            seed_medical_knowledge.validate_knowledge_dataset([])

    def test_medical_seed_uses_content_hash_conflict_target(self):
        response = MagicMock()
        response.getcode.return_value = 204
        response.__enter__.return_value = response
        with patch("seed_medical_knowledge.urllib.request.urlopen", return_value=response) as urlopen:
            self.assertEqual(
                seed_medical_knowledge.upsert_to_supabase(
                    [{"content_hash": "digest"}], "https://project.supabase.co", "service-role"
                ),
                (True, 204, ""),
            )
        request = urlopen.call_args.args[0]
        self.assertTrue(request.full_url.endswith("medical_knowledge?on_conflict=content_hash"))
        self.assertEqual(request.get_header("Prefer"), "resolution=merge-duplicates")

    def test_medical_seed_marks_partial_batch_import_as_failed(self):
        records = [{"id": index} for index in range(6)]
        output = io.StringIO()
        with patch("seed_medical_knowledge.upsert_to_supabase", side_effect=[
            (True, 201, ""), (False, 503, "private provider response")
        ]) as upsert, contextlib.redirect_stdout(output):
            uploaded, failed = seed_medical_knowledge.upload_chunks(
                records, "https://project.supabase.co", "service-role", batch_size=5
            )
        self.assertEqual(uploaded, 5)
        self.assertTrue(failed)
        self.assertEqual(upsert.call_count, 2)
        self.assertNotIn("private provider response", output.getvalue())

    def test_all_medical_seed_manifests_require_specific_sources(self):
        lab_rows = json.loads((ROOT / "data/seed_lab_clinical_guidelines.json").read_text())
        rag_seed_contract.validate_knowledge_dataset(lab_rows)
        for filename in ("seed_extended_medical_knowledge.json", "seed_multisource_medical_knowledge.json"):
            rows = json.loads((ROOT / "data" / filename).read_text())
            with self.subTest(dataset=filename), self.assertRaises(ValueError):
                rag_seed_contract.validate_knowledge_dataset(rows)

    def test_rag_seeders_pin_idempotency_and_reset_review_on_upsert(self):
        for module_name in (
            "seed_medical_knowledge", "seed_extended_knowledge",
            "seed_multisource_knowledge", "seed_lab_guidelines",
            "seed_skin_guidelines", "seed_wound_guidelines",
        ):
            with self.subTest(seeder=module_name):
                script = (ROOT / "scripts" / f"{module_name}.py").read_text()
                self.assertIn("?on_conflict=content_hash", script)
                self.assertIn('"clinical_review_status": "unreviewed"', script)

    def test_embedding_contract_rejects_non_finite_or_wrong_dimension_vectors(self):
        self.assertTrue(rag_seed_contract.is_valid_embedding([0.25] * 768))
        self.assertFalse(rag_seed_contract.is_valid_embedding([0.25] * 767))
        self.assertFalse(rag_seed_contract.is_valid_embedding([float("nan")] * 768))
        self.assertFalse(rag_seed_contract.is_valid_embedding([True] * 768))

    def test_skin_wound_seed_upserts_are_idempotent_by_content_hash(self):
        response = MagicMock()
        response.status = 204
        response.__enter__.return_value = response
        for seed_module in (seed_skin_guidelines, seed_wound_guidelines):
            with self.subTest(seed=seed_module.__name__), patch(
                f"{seed_module.__name__}.urllib.request.urlopen",
                return_value=response,
            ) as urlopen:
                self.assertTrue(seed_module.upsert_to_supabase(
                    [{"content_hash": "hash", "clinical_review_status": "unreviewed"}],
                    "https://project.supabase.co",
                    "service-role",
                ))
                request = urlopen.call_args.args[0]
                self.assertTrue(request.full_url.endswith("medical_knowledge?on_conflict=content_hash"))
                self.assertEqual(request.get_header("Prefer"), "resolution=merge-duplicates")


if __name__ == "__main__":
    unittest.main()
