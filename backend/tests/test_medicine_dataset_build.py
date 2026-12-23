"""Dataset obat dibangun dari Cek BPOM (registrasi) + monografi PIONAS (klinis).

Tes ini tidak memakai jaringan: memeriksa file repo dan logika pemilihan produk.
"""
import json
import re
import sys
import unittest
from datetime import date, datetime, timezone
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import build_medicine_dataset as builder  # noqa: E402
import seed_medicines  # noqa: E402

TODAY = date(2026, 12, 21)


class FakeBpom:
    def __init__(self, products):
        self.products = products  # list of (row, info)

    def search(self, product_name="", ingredients=""):
        return [row for row, _ in self.products]

    def detail(self, row):
        info = next(i for r, i in self.products if r is row)
        return f"https://cekbpom.pom.go.id/produk/{row['PRODUCT_ID']}/05/detail", info


def product(nie, composition, form="TABLET", expires="2031-01-01", package="DUS, 10 STRIP @ 10 TABLET"):
    row = {"PRODUCT_ID": nie, "PRODUCT_REGISTER": nie, "PRODUCT_DATE": "2026-01-01",
           "PRODUCT_NAME": composition, "PRODUCT_PACKAGE": package}
    return row, {"expires": expires, "composition": composition, "registrant": "X", "form": form}


TARGET = {"label": "Parasetamol Tablet", "pionas": "x", "bpom_name": "PARACETAMOL",
          "ingredient": "PARACETAMOL", "form": "TABLET"}


class MedicineDatasetTests(unittest.TestCase):
    def test_repo_dataset_passes_seed_gate_with_official_sources(self):
        rows = json.loads((ROOT / "data" / "seed_medicines.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(rows), 30)
        # Umur verified_at dinetralkan agar tes tidak gagal sendiri setelah 90 hari.
        now = datetime.now(timezone.utc).isoformat()
        seed_medicines.validate_medicine_dataset([{**row, "verified_at": now} for row in rows])
        for row in rows:
            nie = row["bpom_registration_number"]
            self.assertRegex(nie, r"^[DG][BTK]L\d{10}[AB]\d$")
            self.assertEqual(row["drug_class"], builder.DRUG_CLASS[nie[1]])
            self.assertEqual(row["is_prescription_required"], nie[1] == "K")
            self.assertRegex(row["source_url"], r"^https://cekbpom\.pom\.go\.id/produk/[A-Z0-9]+/\d+/detail$")
            self.assertRegex(row["clinical_source_url"], r"^https://pionas\.pom\.go\.id/monografi/[a-z0-9-]+$")
            self.assertTrue(row["clinical_source_archive"].startswith("https://web.archive.org/web/"))
            for field in ("indication", "standard_dosage"):
                self.assertTrue(row[field])
                self.assertNotRegex(row[field], r"Kontak PIO Nas|HALOBPOM|^(?i:lihat)\b[^.;]*[.;]?$")

    def test_targets_have_unique_monographs_and_no_unverifiable_strength(self):
        targets = json.loads((ROOT / "data" / "medicine_targets.json").read_text(encoding="utf-8"))
        self.assertEqual(len({t["pionas"] for t in targets}), len(targets))
        for target in targets:
            self.assertIn(target["form"], builder.FORM_SYNONYMS)
            self.assertNotRegex(target["label"], r"\d\s*(mg|%)", "kekuatan tidak tercantum di detail BPOM")


class PickProductTests(unittest.TestCase):
    def test_rejects_combination_without_separator(self):
        bpom = FakeBpom([product("GKL2613329309A1", "PARACETAMOL TRAMADOL HYDROCHLORIDE")])
        self.assertIsNone(builder.pick_product(bpom, TARGET, TODAY))

    def test_rejects_similar_ingredient_name(self):
        target = {**TARGET, "ingredient": "CHLORPHENAMINE"}
        bpom = FakeBpom([product("DKL7219930204A1", "DEXAMETHASONE DEXCHLORPHENIRAMINE MALEATE")])
        self.assertIsNone(builder.pick_product(bpom, target, TODAY))

    def test_accepts_salt_and_formulation_words(self):
        target = {**TARGET, "ingredient": "OMEPRAZOLE", "form": "KAPSUL"}
        bpom = FakeBpom([product("GKL2631118603A1", "KOMBINASI-OMEPRAZOLE PELLETS 8,5%", form="KAPSUL LEPAS TUNDA",
                                 package="DUS, 3 STRIP @ 10 KAPSUL")])
        self.assertEqual(builder.pick_product(bpom, target, TODAY)[0]["PRODUCT_REGISTER"], "GKL2631118603A1")

    def test_rejects_wrong_form_expiring_and_non_drug_registrations(self):
        bpom = FakeBpom([
            product("GBL2216010337A1", "PARACETAMOL", form="SIRUP"),
            product("GBL1815628137A1", "PARACETAMOL", expires="2027-01-31"),
            product("SD265052541", "PARACETAMOL"),
        ])
        self.assertIsNone(builder.pick_product(bpom, TARGET, TODAY))


class PionasParserTests(unittest.TestCase):
    PAGE = """<div>Anda di sini IONI » OBAT</div>
<div class="field-label">Indikasi:&nbsp;</div><div><p>lihat pada sefaklor.</p></div>
<div class="field-label">Peringatan:&nbsp;</div><div><p>gangguan hati.</p></div>
<div class="field-label">Penggunaan:&nbsp;</div><div><p>oleskan dua kali sehari</p><p>Bila perlu ulangi.</p></div>
<div>Kontak PIO Nas</div><div>HALOBPOM Jln. Percetakan Negara</div>"""

    def _sections(self, page):
        snapshot = {"archived_snapshots": {"closest": {"url": "http://web.archive.org/web/2020/http://pionas.pom.go.id/monografi/x"}}}
        with patch.object(builder, "fetch", side_effect=[json.dumps(snapshot), page]):
            return builder.pionas_sections(None, "x")

    def test_cross_reference_only_indication_is_rejected(self):
        with self.assertRaises(LookupError):
            self._sections(self.PAGE)

    def test_topical_usage_becomes_dosage_and_footer_is_cut(self):
        page = self.PAGE.replace("lihat pada sefaklor.", "lihat dosis; infeksi kulit.")
        sections, archive = self._sections(page)
        self.assertEqual(sections["Indikasi"], "lihat dosis; infeksi kulit.")
        self.assertEqual(sections["Dosis"], "oleskan dua kali sehari Bila perlu ulangi.")
        self.assertNotIn("HALOBPOM", " ".join(sections.values()))
        self.assertTrue(archive.startswith("https://web.archive.org/"))


if __name__ == "__main__":
    unittest.main()
