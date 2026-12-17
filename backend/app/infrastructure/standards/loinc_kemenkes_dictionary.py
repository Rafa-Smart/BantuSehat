"""
MediCore AI — Kamus Master LOINC & Rentang Nilai Rujukan Kemenkes RI
Sumber Acuan:
1. Pedoman Interpretasi Data Klinik Kemenkes RI
2. Standar LOINC (Logical Observation Identifiers Names and Codes) KFA Kemenkes
3. Daftar nilai kritis laboratorium UPK Kemenkes (dokumen IKU-17):
   https://upk.kemkes.go.id/new/__assets/dokumen/c7849fb5f83536298ff3fc7dfb92f464.pdf

Ambang kritis pada sumber tersebut dibedakan menurut kelompok umur. Hanya
ambang yang tercantum eksplisit untuk dewasa yang diaktifkan di kamus ini.
"""

import re
from typing import Dict, List, Optional, Tuple
from app.domain.entities.lab_record import LabValueStatus
from app.infrastructure.standards.cbc_printed_tests import CBC_PRINTED_INTERVAL_TESTS

LOINC_KEMENKES_MASTER = [
    {
        "canonical_name": "Hemoglobin",
        "loinc_code": "718-7",
        "aliases": ["hemoglobin", "hb", "hgb"],
        "unit": "g/dL",
        "male_range": (13.0, 17.5),
        "female_range": (12.0, 15.5),
        "panic_min": 5.0,      # UPK Kemenkes dewasa: <= 5 g/dL
        "panic_max": 20.0,
        "description": "Protein pembawa oksigen dalam sel darah merah"
    },
    {
        "canonical_name": "Leukosit",
        "loinc_code": "6690-2",
        "aliases": ["leukosit", "wbc", "al", "angka leukosit", "white blood cell", "sel darah putih"],
        "unit": "/uL",
        "male_range": (4000.0, 10000.0),
        "female_range": (4000.0, 10000.0),
        "panic_min": 2000.0,   # Agranulositosis berat (risiko sepsis fatal)
        "panic_max": 40000.0,  # UPK Kemenkes dewasa: >= 40 x 10^3/uL
        "description": "Sel darah putih penanda infeksi dan daya tahan tubuh"
    },
    {
        "canonical_name": "Trombosit",
        "loinc_code": "777-3",
        "aliases": ["trombosit", "platelet", "platelets", "platelet count", "plt", "at", "angka trombosit"],
        "unit": "/uL",
        "male_range": (150000.0, 450000.0),
        "female_range": (150000.0, 450000.0),
        "panic_min": 20000.0,  # Risiko perdarahan spontan masif / syok DBD
        "panic_max": 1000000.0,
        "description": "Keping darah penentu proses pembekuan darah"
    },
    {
        "canonical_name": "Hematokrit",
        "loinc_code": "4544-3",
        "aliases": ["hematokrit", "hematocrit", "ht", "hct", "pcv"],
        "unit": "%",
        "male_range": (40.0, 52.0),
        "female_range": (36.0, 48.0),
        "panic_min": 20.0,
        "panic_max": 60.0,     # Hemokonsentrasi berat (tanda kebocoran plasma DBD)
        "description": "Persentase volume sel darah merah terhadap volume darah total"
    },
    {
        "canonical_name": "Eritrosit",
        "loinc_code": "789-8",
        "aliases": ["eritrosit", "rbc", "red blood cell", "sel darah merah"],
        "unit": "10^6/uL",
        "male_range": (4.5, 5.9),
        "female_range": (4.1, 5.1),
        "panic_min": None,
        "panic_max": None,
        "description": "Jumlah sel darah merah dalam darah perifer"
    },
    {
        "canonical_name": "MCV",
        "loinc_code": "787-2",
        "aliases": ["mcv", "mean corpuscular volume"],
        "unit": "fL",
        "male_range": (80.0, 100.0),
        "female_range": (80.0, 100.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Volume rata-rata sel darah merah (penanda mikrositik/makrositik)"
    },
    {
        "canonical_name": "MCH",
        "loinc_code": "785-6",
        "aliases": ["mch", "mean corpuscular hemoglobin"],
        "unit": "pg",
        "male_range": (27.0, 33.0),
        "female_range": (27.0, 33.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Kadar rata-rata hemoglobin per sel darah merah"
    },
    {
        "canonical_name": "MCHC",
        "loinc_code": "786-4",
        "aliases": ["mchc", "mean corpuscular hemoglobin concentration"],
        "unit": "g/dL",
        "male_range": (32.0, 36.0),
        "female_range": (32.0, 36.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Konsentrasi rata-rata hemoglobin di dalam sel darah merah"
    },
    {
        "canonical_name": "Gula Darah Puasa",
        "loinc_code": "1558-6",
        "aliases": ["gula darah puasa", "gdp", "fasting glucose", "glukosa puasa"],
        "unit": "mg/dL",
        "male_range": (70.0, 99.0),
        "female_range": (70.0, 99.0),
        "panic_min": 40.0,     # UPK Kemenkes dewasa: glukosa < 40 mg/dL
        "panic_max": 450.0,    # UPK Kemenkes dewasa: glukosa > 450 mg/dL
        "panic_min_inclusive": False,
        "panic_max_inclusive": False,
        "description": "Kadar glukosa setelah berpuasa minimal 8 jam"
    },
    {
        "canonical_name": "Gula Darah Sewaktu",
        "loinc_code": "2339-0",
        "aliases": ["gula darah sewaktu", "gds", "random blood glucose", "glukosa sewaktu", "gula darah acak"],
        "unit": "mg/dL",
        "male_range": (70.0, 140.0),
        "female_range": (70.0, 140.0),
        "panic_min": 40.0,
        "panic_max": 450.0,
        "panic_min_inclusive": False,
        "panic_max_inclusive": False,
        "description": "Kadar glukosa darah tanpa persiapan puasa khusus"
    },
    {
        "canonical_name": "HbA1c",
        "loinc_code": "4548-4",
        "aliases": ["hba1c", "hbalc", "a1c", "glycated hemoglobin"],
        "unit": "%",
        "male_range": (4.0, 5.6),
        "female_range": (4.0, 5.6),
        # HbA1c reflects longer-term glycemia; no acute critical threshold is
        # enabled without a reviewed source specific to this product.
        "panic_min": None,
        "panic_max": None,
        "description": "Rerata kontrol gula darah selama 3 bulan terakhir"
    },
    {
        "canonical_name": "Kolesterol Total",
        "loinc_code": "2093-3",
        "aliases": ["kolesterol total", "chol total", "total cholesterol", "cholesterol", "chol"],
        "unit": "mg/dL",
        "male_range": (120.0, 200.0),
        "female_range": (120.0, 200.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Jumlah keseluruhan kolesterol dalam darah"
    },
    {
        "canonical_name": "Kolesterol LDL",
        "loinc_code": "13457-7",
        "aliases": ["kolesterol ldl", "ldl", "ldl-c", "kolesterol jahat"],
        "unit": "mg/dL",
        "male_range": (50.0, 100.0),
        "female_range": (50.0, 100.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Kolesterol aterogenik penumpuk plak pembuluh darah"
    },
    {
        "canonical_name": "Kolesterol HDL",
        "loinc_code": "2085-9",
        "aliases": ["kolesterol hdl", "hdl", "hdl-c", "kolesterol baik"],
        "unit": "mg/dL",
        "male_range": (40.0, 70.0),
        "female_range": (50.0, 85.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Kolesterol pelindung pembuluh darah jantung"
    },
    {
        "canonical_name": "Trigliserida",
        "loinc_code": "2571-8",
        "aliases": ["trigliserida", "triglyceride", "tg"],
        "unit": "mg/dL",
        "male_range": (50.0, 150.0),
        "female_range": (50.0, 150.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Kadar lemak darah cadangan energi"
    },
    {
        "canonical_name": "Asam Urat",
        "loinc_code": "3084-1",
        "aliases": ["asam urat", "uric acid", "serum urate", "au"],
        "unit": "mg/dL",
        "male_range": (3.5, 7.2),
        "female_range": (2.6, 6.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Hasil akhir metabolisme zat purin"
    },
    {
        "canonical_name": "Ureum",
        "loinc_code": "3094-0",
        "aliases": ["ureum", "urea", "ur", "bun", "blood urea nitrogen"],
        "unit": "mg/dL",
        "male_range": (8.0, 24.0),
        "female_range": (8.0, 24.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Produk sisa pemecahan protein yang dibuang ginjal"
    },
    {
        "canonical_name": "Kreatinin",
        "loinc_code": "2160-0",
        "aliases": ["kreatinin", "kreatinin serum", "creatinine", "serum creatinine", "cr"],
        "unit": "mg/dL",
        "male_range": (0.7, 1.3),
        "female_range": (0.6, 1.1),
        "panic_min": None,
        "panic_max": None,
        "description": "Penanda utama laju filtrasi dan fungsi ginjal"
    },
    {
        "canonical_name": "SGOT / AST",
        "loinc_code": "1920-8",
        "aliases": ["sgot", "ast", "aspartate aminotransferase"],
        "unit": "U/L",
        "male_range": (0.0, 35.0),
        "female_range": (0.0, 31.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Enzim intraseluler sel hati dan otot jantung"
    },
    {
        "canonical_name": "SGPT / ALT",
        "loinc_code": "1742-6",
        "aliases": ["sgpt", "alt", "alanine aminotransferase"],
        "unit": "U/L",
        "male_range": (0.0, 45.0),
        "female_range": (0.0, 34.0),
        "panic_min": None,
        "panic_max": None,
        "description": "Enzim spesifik peradangan atau kerusakan sel hati"
    }
]

def find_loinc_entry(text: str) -> Optional[dict]:
    """Match the most specific whole-word alias; short aliases must not match inside names."""
    text_lower = text.lower().strip()
    aliases = sorted(
        ((alias, entry) for entry in (*LOINC_KEMENKES_MASTER, *CBC_PRINTED_INTERVAL_TESTS) for alias in entry["aliases"]),
        key=lambda pair: len(pair[0]),
        reverse=True,
    )
    for alias, entry in aliases:
        if re.search(r"(?<!\w)" + re.escape(alias) + r"(?!\w)", text_lower):
            return entry
    return None

def evaluate_lab_value(
    entry: dict,
    value: float,
    gender: str,
    reference_range: Optional[Tuple[float, float]] = None,
    patient_age_years: Optional[int] = None,
) -> Tuple[LabValueStatus, bool, float, float]:
    """
    Menghitung status klinis nilai laboratorium secara matematis deterministik:
    - PANIC (ambang kritis dewasa UPK Kemenkes, hanya jika umur diketahui >= 18)
    - LOW (Di bawah batas rujukan)
    - HIGH (Di atas batas rujukan)
    - NORMAL (Dalam rentang rujukan)
    """
    normalized_gender = gender.lower()
    if normalized_gender not in {"male", "female"}:
        raise ValueError("Jenis acuan laboratorium harus male atau female.")
    r_min, r_max = reference_range or entry[f"{normalized_gender}_range"]
    if r_min >= r_max:
        raise ValueError("Rentang rujukan laboratorium tidak valid.")
    p_min = entry.get("panic_min")
    p_max = entry.get("panic_max")

    # Cited UPK critical thresholds are adult-specific; never apply them when
    # patient age is unknown or the patient is under 18.
    adult_thresholds_apply = patient_age_years is not None and patient_age_years >= 18
    min_is_critical = adult_thresholds_apply and p_min is not None and (
        value <= p_min if entry.get("panic_min_inclusive", True) else value < p_min
    )
    max_is_critical = adult_thresholds_apply and p_max is not None and (
        value >= p_max if entry.get("panic_max_inclusive", True) else value > p_max
    )
    if min_is_critical or max_is_critical:
        return LabValueStatus.PANIC, True, r_min, r_max

    # Evaluasi Rentang Standar
    if value < r_min:
        return LabValueStatus.LOW, False, r_min, r_max
    elif value > r_max:
        return LabValueStatus.HIGH, False, r_min, r_max
    else:
        return LabValueStatus.NORMAL, False, r_min, r_max
