"""scripts/seed_manifest.json adalah satu-satunya daftar seeder.

`./bantusehat seed` dan `docker/seed.py` membacanya, sehingga laptop mana pun
menghasilkan isi database yang sama. Tes ini mencegah seeder terlupa.
"""
import json
import re
import runpy
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = json.loads((ROOT / "scripts" / "seed_manifest.json").read_text(encoding="utf-8"))
GROUPS = MANIFEST["groups"]

# Skrip di scripts/ yang bukan seeder basis data (pembuat dataset, impor manual, aset aplikasi).
# seed_demo_accounts.py: alat manual akun demo (punya subperintah seed/reset), sengaja tidak ikut `db seed` otomatis.
NOT_DATABASE_SEEDERS = {"acquire_public_datasets.py", "sync_onboarding_assets.py", "seed_demo_accounts.py"}

# Seeder yang sengaja dipensiunkan: katalog obat diambil live dari Cek BPOM, tidak di-seed.
RETIRED_SEEDERS = {"seed_medicines.py"}


def _steps():
    return [(g, s) for g in GROUPS for s in g["steps"]]


class SeedManifestTests(unittest.TestCase):
    def test_keys_and_names_are_unique(self):
        for field in ("key", "name"):
            values = [g[field] for g in GROUPS]
            self.assertEqual(len(values), len(set(values)), field)

    def test_every_step_script_and_source_exists(self):
        for group, step in _steps():
            self.assertTrue((ROOT / "scripts" / step["script"]).is_file(), step["script"])
            self.assertIsInstance(step["args"], list)
        for group in GROUPS:
            for source in group["sources"]:
                self.assertTrue((ROOT / source).exists(), f"{group['key']}: {source}")

    def test_every_database_seeder_in_scripts_is_registered_exactly_once(self):
        on_disk = {p.name for p in (ROOT / "scripts").glob("seed_*.py")} | {"sync_screening_to_supabase.py"}
        registered = [s["script"] for _, s in _steps()]
        self.assertEqual(len(registered), len(set(registered)), "seeder terdaftar ganda")
        self.assertEqual(set(registered), on_disk - NOT_DATABASE_SEEDERS - RETIRED_SEEDERS)
        self.assertFalse(RETIRED_SEEDERS & set(registered), "seeder pensiun tidak boleh terdaftar")

    def test_fingerprint_sources_cover_each_step_script(self):
        for group, step in _steps():
            self.assertIn(f"scripts/{step['script']}", group["sources"], group["key"])

    def test_fingerprint_sources_cover_every_seed_data_file(self):
        covered = {src for g in GROUPS for src in g["sources"]}
        seed_files = {f"data/{p.name}" for p in (ROOT / "data").glob("seed_*.json")}
        seed_files.add("data/clinical_review_decisions.json")
        seed_files -= {"data/seed_medicines.json"}  # pensiun: katalog obat diambil live
        self.assertEqual(seed_files - covered, set())

    def test_review_decisions_trigger_the_rag_group(self):
        knowledge = next(g for g in GROUPS if g["key"] == "knowledge")
        self.assertIn("data/clinical_review_decisions.json", knowledge["sources"])
        self.assertIn("scripts/clinical_review_decisions.py", knowledge["sources"])
        self.assertTrue(knowledge["needs_gemini"])

    def test_non_cancer_seeder_runs_with_apply_because_default_is_dry_run(self):
        step = next(s for _, s in _steps() if s["script"] == "seed_non_cancer_skin_wound_knowledge.py")
        self.assertEqual(step["args"], ["--apply"])

    def test_medicines_are_no_longer_seeded(self):
        self.assertNotIn("medicines", [g["key"] for g in GROUPS])

    def test_medicine_data_change_does_not_retrigger_rag_embeddings(self):
        knowledge = next(g for g in GROUPS if g["key"] == "knowledge")
        self.assertNotIn("data/seed_medicines.json", knowledge["sources"])
        self.assertNotIn("data", knowledge["sources"])

    def test_cli_and_docker_read_the_manifest_without_a_second_list(self):
        cli = "\n".join(  # perintah tinggal di cli_*.py; berkas utama hanya merangkai
            p.read_text(encoding="utf-8")
            for p in [ROOT / "bantusehat", *sorted((ROOT / "scripts/bantusehat_setup").glob("cli_*.py"))]
        )
        docker = (ROOT / "docker" / "seed.py").read_text(encoding="utf-8")
        for text in (cli, docker):
            self.assertIn("seed_manifest.json", text)
            self.assertNotRegex(text, r'"seed_[a-z_]+\.py"')
        self.assertNotIn("SEED_SCRIPTS", cli)

    def test_every_group_declares_tables_to_verify_after_seeding(self):
        for group in GROUPS:
            self.assertTrue(group["verify"], group["key"])
            for spec in group["verify"]:
                self.assertTrue(spec["table"] and spec["label"], group["key"])
                self.assertGreaterEqual(spec["min"], 1)

    def test_rag_group_verifies_that_embeddings_exist_not_just_rows(self):
        knowledge = next(g for g in GROUPS if g["key"] == "knowledge")
        self.assertTrue(any(v.get("filter") == "embedding=not.is.null" for v in knowledge["verify"]))

    def test_cli_loads_manifest_groups(self):
        module = runpy.run_path(str(ROOT / "bantusehat"), run_name="bantusehat_under_test")
        self.assertEqual([g["key"] for g in module["_seed_groups"]()], [g["key"] for g in GROUPS])


if __name__ == "__main__":
    unittest.main()
