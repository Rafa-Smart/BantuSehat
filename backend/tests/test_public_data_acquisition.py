"""Unit tests for public dataset acquisition and staging pipeline."""

import os
import sys
import unittest
from pathlib import Path

# Add scripts directory to sys.path
ROOT_DIR = Path(__file__).resolve().parents[2]
SCRIPTS_DIR = ROOT_DIR / "scripts"
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from acquire_public_datasets import (
    ALLOWED_DOMAINS,
    DataAcquisitionRunner,
    compute_sha256,
    validate_url_against_allowlist,
)


class PublicDataAcquisitionTests(unittest.TestCase):
    def test_allowlist_enforcement(self):
        """Memastikan hanya domain resmi HTTPS yang diizinkan."""
        # Allowed domains
        valid_urls = [
            "https://github.com/abachaa/MedQuAD",
            "https://raw.githubusercontent.com/ClinOCR-Bench/ClinOCR-Bench/main/README.md",
            "https://data.mendeley.com/public-files/datasets/zr7vgbcyr2/files/fa850265/file_downloaded",
            "https://jdih.kemkes.go.id/peraturan/detail/kmk-1186-2022",
            "https://satudata.pom.go.id/datasets/364",
            "https://satusehat.kemkes.go.id/platform/docs",
            "https://loinc.org/get/",
        ]
        for url in valid_urls:
            validate_url_against_allowlist(url)

        # Insecure or unapproved domains
        invalid_urls = [
            "http://github.com/abachaa/MedQuAD",  # Insecure HTTP
            "https://unknown-scrape-site.com/dataset.zip",  # Wild domain
            "https://unverified-qa-indonesia.org/data.json",  # Unapproved
            "ftp://files.example.com/data",  # Invalid scheme
        ]
        for url in invalid_urls:
            with self.assertRaises(ValueError):
                validate_url_against_allowlist(url)

    def test_sha256_computation(self):
        """Memastikan hashing SHA-256 akurat dan konsisten."""
        sample_data = b"HEALTY safe staging pipeline test payload"
        expected_hash = "698ed274e293283cab2bcc2e5fe370a8c6e05812bd8f68d9062f797d37fd00ab"
        self.assertEqual(compute_sha256(sample_data), expected_hash)

    def test_dry_run_execution(self):
        """Memastikan dry-run memvalidasi seluruh sumber tanpa mengunduh data besar."""
        runner = DataAcquisitionRunner(
            root_dir=ROOT_DIR,
            staging_dir=ROOT_DIR / "data" / "staging",
            dry_run=True,
        )
        summary = runner.run_all()
        self.assertTrue(summary["dry_run"])
        sources = summary["sources"]

        self.assertIn("medquad", sources)
        self.assertEqual(sources["medquad"]["status"], "dry_run_verified")
        self.assertEqual(sources["medquad"]["license"], "CC-BY-4.0")

        self.assertIn("clinocr_bench", sources)
        self.assertEqual(sources["clinocr_bench"]["license"], "MIT")

        self.assertIn("pad_ufes_20", sources)
        self.assertEqual(sources["pad_ufes_20"]["license"], "CC-BY-4.0")

        self.assertIn("kemkes_pnpk", sources)
        self.assertEqual(sources["kemkes_pnpk"]["clinical_review_status"], "unreviewed")

        self.assertIn("loinc", sources)
        self.assertIn("official_apis", sources)

    def test_staging_separation_and_review_gate_enforcement(self):
        """Memastikan setiap tipe data diarahkan ke staging terpisah dan berstatus unreviewed."""
        manifest_path = ROOT_DIR / "data" / "staging" / "manifests" / "staging_provenance_manifest.json"
        if manifest_path.exists():
            import json
            with open(manifest_path, "r", encoding="utf-8") as f:
                manifest = json.load(f)

            sources = manifest["sources"]
            # 1. MedQuAD -> rag_staging
            self.assertEqual(sources["medquad"]["import_target"], "rag_staging")
            self.assertEqual(sources["medquad"]["clinical_review_status"], "unreviewed")

            # 2. ClinOCR-Bench -> evaluation_assets
            self.assertEqual(sources["clinocr_bench"]["import_target"], "evaluation_assets")
            self.assertEqual(sources["clinocr_bench"]["clinical_review_status"], "unreviewed")

            # 3. PAD-UFES-20 -> vision_research_staging
            self.assertEqual(sources["pad_ufes_20"]["import_target"], "vision_research_staging")
            self.assertEqual(sources["pad_ufes_20"]["clinical_review_status"], "unreviewed")

            # 4. Kemenkes PNPK -> rag_staging
            self.assertEqual(sources["kemkes_pnpk"]["import_target"], "rag_staging")
            self.assertEqual(sources["kemkes_pnpk"]["clinical_review_status"], "unreviewed")


if __name__ == "__main__":
    unittest.main()
