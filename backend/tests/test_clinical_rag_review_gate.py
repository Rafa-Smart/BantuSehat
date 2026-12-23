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
import clinical_review_decisions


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

    def test_superseded_multisource_revocation_never_targets_current_seed_chunks(self):
        migration = (ROOT / "scripts/migration_revoke_superseded_multisource_guidance.sql").read_text(
            encoding="utf-8"
        )
        revoked = set(re.findall(r"'([0-9a-f]{64})'", migration))
        self.assertEqual(len(revoked), 15)
        self.assertNotIn("delete from", migration.lower())
        current = {
            rag_seed_contract.compute_hash(row["content_chunk"])
            for path in (ROOT / "data").glob("seed_*knowledge*.json")
            for row in json.loads(path.read_text(encoding="utf-8"))
        }
        self.assertFalse(revoked & current)

    def test_skin_wound_seeders_take_review_state_only_from_recorded_decisions(self):
        for script_name in ("seed_skin_guidelines.py", "seed_wound_guidelines.py"):
            script = (ROOT / "scripts" / script_name).read_text(encoding="utf-8")
            self.assertIn("**review_fields(content_hash)", script)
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
            with self.subTest(dataset=filename):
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
                self.assertIn("**review_fields(", script)
                self.assertNotIn('"clinical_review_status": "approved"', script)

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


def _all_seed_chunks():
    """(content_hash, chunk) untuk setiap chunk RAG yang dikelola seeder di repo."""
    chunks = []
    for name in (
        "seed_medical_knowledge", "seed_extended_medical_knowledge",
        "seed_multisource_medical_knowledge", "seed_non_cancer_skin_wound_knowledge",
        "seed_lab_clinical_guidelines",
    ):
        for item in json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8")):
            chunks.append((rag_seed_contract.compute_hash(item["content_chunk"]), item))
    for item in seed_skin_guidelines.SKIN_KNOWLEDGE_CHUNKS + seed_wound_guidelines.WOUND_KNOWLEDGE_CHUNKS:
        chunks.append((rag_seed_contract.compute_hash(item["content"]), item))
    return chunks


class ClinicalReviewDecisionsTests(unittest.TestCase):
    def setUp(self):
        self.decisions = clinical_review_decisions.load_decisions()
        self.chunks = dict(_all_seed_chunks())

    def test_every_decision_points_to_a_chunk_that_the_seeders_manage(self):
        self.assertTrue(self.decisions)
        self.assertEqual(set(self.decisions) - set(self.chunks), set())

    def test_decisions_never_reapprove_superseded_chunks(self):
        superseded = (ROOT / "scripts/migration_revoke_superseded_multisource_guidance.sql").read_text(encoding="utf-8")
        self.assertEqual(set(re.findall(r"'([0-9a-f]{64})'", superseded)) & set(self.decisions), set())

    def test_every_approval_is_honestly_labelled_as_not_clinician_verified(self):
        for content_hash, decision in self.decisions.items():
            with self.subTest(chunk=decision.get("chunk")):
                self.assertIn("belum diverifikasi klinisi", decision["reviewed_by"].lower())
                self.assertIn("BELUM diverifikasi klinisi", decision["notes"])
                self.assertNotIn("Verified for Competition", json.dumps(decision))

    def test_deliberately_accepted_high_risk_chunks_carry_their_own_caveat(self):
        notes = {self.chunks[h].get("icd_10_code"): d["notes"] for h, d in self.decisions.items()}
        typhoid = [d["notes"] for h, d in self.decisions.items() if self.chunks[h].get("icd_10_code") == "A01.0"]
        self.assertTrue(typhoid)
        self.assertTrue(all("2026" in n for n in typhoid))
        skin_wound_hashes = {
            rag_seed_contract.compute_hash(item["content"])
            for item in seed_skin_guidelines.SKIN_KNOWLEDGE_CHUNKS + seed_wound_guidelines.WOUND_KNOWLEDGE_CHUNKS
        }
        accepted = skin_wound_hashes & set(self.decisions)
        self.assertEqual(len(accepted), 10)
        self.assertTrue(all("sumber primer" in self.decisions[h]["notes"] for h in accepted))

    def test_review_fields_default_to_unreviewed_with_all_four_columns(self):
        fields = clinical_review_decisions.review_fields("0" * 64, {})
        self.assertEqual(fields, {
            "clinical_review_status": "unreviewed", "clinical_reviewed_at": None,
            "clinical_reviewed_by": None, "clinical_review_notes": None,
        })

    def test_changed_content_loses_approval_because_decision_is_bound_to_hash(self):
        approved_hash, decision = next(iter(self.decisions.items()))
        approved = clinical_review_decisions.review_fields(approved_hash)
        self.assertEqual(approved["clinical_review_status"], "approved")
        self.assertEqual(approved["clinical_reviewed_by"], decision["reviewed_by"])
        edited = rag_seed_contract.compute_hash("isi chunk yang sudah diubah")
        self.assertEqual(
            clinical_review_decisions.review_fields(edited)["clinical_review_status"], "unreviewed"
        )

    def test_invalid_decisions_are_rejected(self):
        good = {"status": "approved", "reviewed_by": "dr. A", "reviewed_at": "2026-11-17T03:56:38+00:00", "notes": None}
        h = "a" * 64
        clinical_review_decisions.validate_decisions({h: good})
        bad_cases = {
            "hash": {"xyz": good},
            "status": {h: {**good, "status": "rejected"}},
            "reviewer": {h: {**good, "reviewed_by": "  "}},
            "naive_time": {h: {**good, "reviewed_at": "2026-11-17T03:56:38"}},
            "no_time": {h: {k: v for k, v in good.items() if k != "reviewed_at"}},
        }
        for name, payload in bad_cases.items():
            with self.subTest(case=name), self.assertRaises(ValueError):
                clinical_review_decisions.validate_decisions(payload)

    def test_missing_decisions_file_fails_loudly_instead_of_dropping_approvals(self):
        with self.assertRaises(ValueError):
            clinical_review_decisions.load_decisions(ROOT / "data" / "tidak_ada.json")


if __name__ == "__main__":
    unittest.main()
