"""Nama alat deteksi dini dalam bahasa pasien, dipakai SOAP dan layar ringkasan."""

from typing import Dict

INSTRUMENT_TITLES: Dict[str, str] = {
    "visual_acuity": "Ketajaman Penglihatan (Snellen)",
    "astigmatism": "Skrining Astigmatisma",
    "color_vision": "Tes Buta Warna",
    "contrast_sensitivity": "Sensitivitas Kontras",
    "amsler_grid": "Amsler Grid (Pusat Pandangan)",
    "near_vision_jaeger": "Baca Dekat (Jaeger)",
    "duochrome_balance": "Tes Duokrom",
    "visual_field_screening": "Skrining Lapang Pandang",
    "hearing_screening": "Skrining Pendengaran Nada Murni",
    "digits_in_noise": "Tes Angka dalam Bising",
    "tinnitus_screening": "Skrining Telinga Berdenging (Tinnitus)",
    "heart_rate_ppg": "Detak Jantung (kamera)",
    "heart_rate": "Detak Jantung",
    "hand_tremor": "Analisis Tremor Tangan",
    "spiral_drawing": "Tes Gambar Spiral",
    "finger_tapping": "Tes Ketukan Jari",
    "balance_romberg": "Tes Keseimbangan Romberg",
    "cognitive_screening": "Skrining Kognitif",
    "cognitive": "Skrining Kognitif",
    "blood_pressure_log": "Catatan Tekanan Darah",
    "blood_pressure": "Catatan Tekanan Darah",
    "glucose_log": "Catatan Gula Darah",
    "blood_glucose": "Catatan Gula Darah",
    "anthropometry": "Berat Badan dan Lingkar Pinggang (IMT)",
    "fetal_movement": "Hitung Gerakan Janin",
    "body_temperature": "Catatan Suhu Tubuh",
    "spo2_log": "Catatan Saturasi Oksigen",
    "sleep_log": "Catatan Tidur",
}
