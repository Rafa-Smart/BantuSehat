"""Scenario harness for DocumentExtractor.parse_lab_text (Task 9).

Every scenario returns the repr of the complete parsed item list (dataclass repr, so every
field incl. original_line is compared) or the exception type and message.
"""

import pathlib

from app.infrastructure.ocr.document_extractor import DocumentExtractor

REPO = pathlib.Path(__file__).resolve().parents[3]
SAMPLE_DIR = REPO / "data" / "sample_scans"
SAMPLES = ["anemia", "dengue", "metabolik", "normal"]

TABLE_HEAD = "| Pemeriksaan | Hasil | Satuan | Nilai Rujukan |\n| --- | --- | --- | --- |\n"

TEXTS = {
    "empty": "",
    "only_noise": "# Judul\n---\nCatatan bebas tanpa tes\n",
    "single_hb": "Hemoglobin: 14.2 g/dL",
    "hb_with_range": "Hemoglobin: 5 g/dL (13 - 17)",
    "hb_range_dash_variants": "Hemoglobin 11,5 g/dL (12 – 16)",
    "hb_loinc_code": "Hemoglobin 718-7: 14.2 g/dL",
    "hb_no_unit": "Hemoglobin: 14.2",
    "hb_range_only": "Hemoglobin: 8 (13 - 17)",
    "hb_gl": "Hemoglobin: 140 g/L",
    "hb_mgdl_unit": "Hemoglobin: 14000 mg/dL",
    "hb_comma_decimal": "Hb 12,5 g/dL 12 - 16",
    "hb_flag_l": "Hemoglobin 9,1 L g/dL (12 - 16)",
    "hb_flag_h": "Hemoglobin 19,1 H g/dL (12 - 16)",
    "hb_reference_marker": "Hemoglobin 13,0 g/dL Nilai Rujukan: 12 - 16",
    "hb_reference_s_d": "Hemoglobin 13,0 g/dL (12 s/d 16)",
    "hb_reference_to": "Hemoglobin 13,0 g/dL [12 to 16]",
    "hb_reference_inverted": "Hemoglobin 13,0 g/dL (16 - 12)",
    "hb_two_ranges": "Hemoglobin 13,0 g/dL (12 - 16) (11 - 15)",
    "hb_less_than_ref": "Hemoglobin 13,0 g/dL < 12",
    "hb_two_numbers": "Hemoglobin 13 14 g/dL",
    "hb_ref_unit_mismatch": "Hemoglobin 13,0 g/dL (120 - 160 g/L)",
    "chol_lt_200": "Kolesterol Total 185 mg/dL < 200",
    "chol_lt_200_paren": "Kolesterol Total 185 mg/dL (< 200)",
    "chol_range": "Kolesterol Total 265 mg/dL (120 - 200)",
    "ldl_range_flags": "Kolesterol LDL 175 H mg/dL 50 - 100",
    "hdl_flag": "Kolesterol HDL 34 L mg/dL 40 - 70",
    "tg_row": "Trigliserida 310 mg/dL Rujukan: 50 - 150",
    "ambiguous_creatinine": "Kreatinin: 1,234 mg/dL",
    "ambiguous_dot": "Kreatinin: 1.234 mg/dL",
    "plt_dot_thousands": "Trombosit: 150.000 /uL",
    "plt_plain": "Trombosit 38000 /uL (150000 - 450000)",
    "plt_ribu": "Trombosit 150 ribu/uL",
    "plt_panic": "Trombosit 15000 /uL",
    "wbc_x103": "Leukosit: 7.5 x10^3/uL",
    "wbc_103": "Leukosit 7,5 10^3/uL (4,0 - 10,0)",
    "wbc_k": "WBC 7.5 K/uL",
    "wbc_cells": "Leukosit 7500 cells/uL",
    "wbc_dot_per_ul": "Leukosit 3.100 /uL (4.000 - 10.000)",
    "wbc_unit_missing_slash": "Leukosit 7.5 g/dL",
    "rbc_million": "Eritrosit 4.8 million/uL (4.1 - 5.1)",
    "rbc_ocr_1076": "Eritrosit 4.8 1076/uL",
    "rbc_caret": "Eritrosit 4,8 10^6/uL",
    "rbc_bad_unit": "Eritrosit 4.8 10^9/L",
    "hct_percent": "Hematokrit 28,0 % 36,0 - 48,0",
    "mcv": "MCV 71,5 fL 80 - 96",
    "mch_mchc": "MCH 23,0 pg 27,0 - 32,0\nMCHC 31,0 g/dL 32,0 - 36,0",
    "hba1c_dot": "HbA1c 8.9 % 4.0 - 5.6",
    "uric_acid": "Asam Urat 8,8 mg/dL (3,5 - 7,2)",
    "sgot_sgpt": "SGOT 28 U/L 0 - 35\nSGPT 36 U/L 0 - 45",
    "sgot_iu": "SGOT 28 IU/L",
    "gula_puasa": "Glukosa Puasa 185 mg/dL 70 - 100",
    "gds": "GDS 250 mg/dL",
    "micro_sign_unit": "Leukosit 7500 /µL",
    "unit_spaced": "Hemoglobin 14 g / dL",
    "duplicate_test": "Hemoglobin 14 g/dL\nHemoglobin 9 g/dL",
    "alias_longest": "Kolesterol HDL 45 mg/dL 40 - 70",
    "multiline_rows": "Hemoglobin\n13,5 g/dL 12 - 16\nHematokrit\n41 % 36 - 48\n\nLeukosit\nCatatan\n",
    "multiline_next_is_test": "Hemoglobin\nHematokrit 41 % 36 - 48",
    "multiline_last_line": "Hemoglobin",
    "multiline_next_no_digit": "Hemoglobin\nbelum keluar",
    "blank_lines_between": "\n\nHemoglobin 14 g/dL\n\n\nHematokrit 40 %\n",
    "heading_and_rule_lines": "# Hemoglobin 14 g/dL\n--- Hemoglobin 14 g/dL\nHematokrit 40 %",
    "table_basic": TABLE_HEAD + "| Hemoglobin | 14,2 | g/dL | 13.0 - 17.0 |\n| Trombosit | 150000 | /uL | 150000 - 450000 |\n| Glukosa Puasa | 115 | mg/dL | 70 - 100 |\n",
    "table_reordered": "| Hasil | Nilai Rujukan | Satuan | Pemeriksaan |\n| 5 | 13 - 17 | g/dL | Hemoglobin |\n",
    "table_no_unit_col": "| Pemeriksaan | Hasil |\n| Hemoglobin | 14 g/dL |\n",
    "table_no_ref_col": "| Parameter | Result | Unit |\n| Hemoglobin | 14 | g/dL |\n",
    "table_ref_header_variants": "| Test | Value | Satuan | Reference Range |\n| Hemoglobin | 14 | g/dL | 12 - 16 |\n",
    "table_ref_normal": "| Test | Nilai | Unit | Normal Range |\n| Hemoglobin | 14 | g/dL | 12 - 16 |\n",
    "table_ref_rentang": "| Pemeriksaan | Hasil | Satuan | Rentang Normal |\n| Hemoglobin | 14 | g/dL | 12 - 16 |\n",
    "table_ref_nilai_rujukan_two": "| Pemeriksaan | Hasil | Satuan | Nilai Rujukan | Ref |\n| Hemoglobin | 14 | g/dL | 12 - 16 | 12 - 17 |\n",
    "table_stray_column": "| Pemeriksaan | Hasil | Satuan | Nilai Rujukan |\n| Hemoglobin | 7 | g/dL | 13 - 17 | stray |",
    "table_two_result_cols": "| Pemeriksaan | Hasil | Result | Satuan |\n| Hemoglobin | 7 | 8 | g/dL |",
    "table_two_unit_cols": "| Pemeriksaan | Hasil | Satuan | Unit |\n| Hemoglobin | 7 | g/dL | g/dL |",
    "table_two_test_cols": "| Pemeriksaan | Parameter | Hasil |\n| Hemoglobin | x | 7 |",
    "table_missing_result_col": "| Pemeriksaan | Parameter | Hasil | Nilai |\n| Hemoglobin | x | 7 | 8 |",
    "table_row_without_pipe": TABLE_HEAD + "Hemoglobin 14 g/dL (12 - 16)\n",
    "table_non_test_row": TABLE_HEAD + "| Catatan | lain | saja | x |\n| Hemoglobin | 14 | g/dL | 12 - 16 |\n",
    "table_header_replaced": TABLE_HEAD + "| Hemoglobin | 14 | g/dL | 12 - 16 |\n| Pemeriksaan | Value | Unit | Normal |\n| Hematokrit | 40 | % | 36 - 48 |\n",
    "table_unit_from_column": "| Pemeriksaan | Hasil | Satuan |\n| Leukosit | 7.5 | x10^3/uL |\n",
    "table_empty_unit_cell": "| Pemeriksaan | Hasil | Satuan |\n| Hemoglobin | 14 g/dL | |\n",
    "table_markdown_leading_spaces": "   | Pemeriksaan | Hasil | Satuan | Nilai Rujukan |\n   | Hemoglobin | 14 | g/dL | 12 - 16 |\n",
    "table_ref_non_range": "| Pemeriksaan | Hasil | Satuan | Nilai Rujukan |\n| Kolesterol Total | 185 | mg/dL | < 200 |\n",
    "loinc_stripped": "Hemoglobin LOINC: 718-7 14,2 g/dL",
    "ref_keyword_cut": "Hemoglobin 14 g/dL normal 12 - 16",
    "negative_value": "Hemoglobin -5 g/dL",
    "plus_value": "Hemoglobin +14 g/dL",
    "huge_value": "Hemoglobin 1" + "0" * 400 + " g/dL",
    "bracket_date": "Hemoglobin 14 g/dL (12 - 16) [10-11-2024]",
    "paren_date_first": "Hemoglobin 14 g/dL (10-11) (12 - 16)",
    "ocr_dropped_dash": "Asam Urat 8,8 mg/dL 3.5 7.2",
    "mixed_sep_dot_comma": "Glukosa Puasa 1.234,5 mg/dL",
    "mixed_sep_comma_dot": "Glukosa Puasa 1,234.5 mg/dL",
    "multi_group_commas": "Kreatinin 1,234,567 mg/dL",
    "bad_number_two_dots": "Hemoglobin 1.2.3 g/dL",
    "reference_keyword_first": "Rujukan Hemoglobin 14 g/dL",
    "second_alias_no_unit": "Hb 14 g/dL normal Hemoglobin (12 - 16)",
    "second_alias_unit_mismatch": "Hb 14 g/dL normal Hemoglobin (12 - 16 U/L)",
    "mixed_report": (
        "LABORATORIUM\nNama: Tn. X\n\nHemoglobin\n9,4 g/dL 13,0 - 17,0\nHematokrit 28 % 40 - 52\n"
        "Leukosit 3.100 /uL 4.000 - 10.000\nTrombosit 38.000 /uL 150.000 - 450.000\n"
        "Glukosa Puasa 185 mg/dL 70 - 100\nKolesterol Total 265 mg/dL < 200\n"
    ),
}

# (name, text key, gender, age)
CASES = []
for _key in TEXTS:
    for _gender, _age in (("male", None), ("female", 30)):
        CASES.append((f"{_key}|{_gender}|{_age}", _key, _gender, _age))
for _key in ("second_alias_no_unit", "second_alias_unit_mismatch", "hb_with_range", "hb_comma_decimal", "table_basic", "mixed_report", "plt_ribu", "single_hb"):
    for _gender, _age in (("male", 10), ("female", 17), ("male", 18), ("female", 0), ("male", 90)):
        CASES.append((f"{_key}|{_gender}|{_age}", _key, _gender, _age))
CASES += [
    ("bad_gender|other|None", "single_hb", "other", None),
    ("bad_gender|empty|None", "single_hb", "", None),
    ("bad_gender|upper|None", "single_hb", "Male", None),
    ("bad_gender_empty_text|x|None", "empty", "x", None),
]
SCENARIOS = {name: (key, gender, age) for name, key, gender, age in CASES}

for _sample in SAMPLES:
    _text = (SAMPLE_DIR / f"sample_lab_{_sample}.txt").read_text(encoding="utf-8")
    TEXTS[f"sample_{_sample}"] = _text
    for _gender, _age in (("male", None), ("female", None), ("male", 32), ("female", 28), ("male", 10), ("female", 5)):
        SCENARIOS[f"sample_{_sample}|{_gender}|{_age}"] = (f"sample_{_sample}", _gender, _age)


def run(name):
    key, gender, age = SCENARIOS[name]
    extractor = DocumentExtractor()
    try:
        return {"items": repr(extractor.parse_lab_text(TEXTS[key], gender, age))}
    except Exception as exc:  # noqa: BLE001 - the exact exception is the pinned behavior
        return {"error": f"{type(exc).__name__}: {exc}"}


def run_keyword_call():
    """The use case calls parse_lab_text with keyword arguments."""
    extractor = DocumentExtractor()
    return repr(extractor.parse_lab_text(raw_text=TEXTS["mixed_report"], gender="male", patient_age_years=40))
