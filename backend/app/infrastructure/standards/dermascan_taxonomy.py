from typing import Dict, Any, Tuple, List
from app.domain.entities.skin_record import LesionRiskLevel, ABCDEAssessment

HAM10000_TAXONOMY: Dict[str, Dict[str, Any]] = {
    "mel": {
        "code": "mel",
        "scientific_name": "Melanoma Maligna",
        "indonesian_name": "Melanoma Maligna (Kanker Kulit Ganas)",
        "risk_level": LesionRiskLevel.HIGH,
        "is_malignant": True,
        "pathology": "Proliferasi atipikal melanosit invasif yang dapat bermetastasis cepat melalui jalur limfatik dan vaskular.",
        "kemenkes_triage": "🔴 RUJUKAN SEGERA (Prioritas Tinggi Maks. 3-7 Hari): Segera rujuk ke Dokter Spesialis Dermatologi Venereologi dan Estetika (Sp.DVE) atau RS Rujukan Kanker (RS Kanker Dharmais / RSUP terdekat) untuk biopsi eksisi dengan batas aman (safety margin). Hindari biopsi insisi.",
        "icd_10": "C43.9"
    },
    "bcc": {
        "code": "bcc",
        "scientific_name": "Basal Cell Carcinoma",
        "indonesian_name": "Karsinoma Sel Basal (BCC)",
        "risk_level": LesionRiskLevel.HIGH,
        "is_malignant": True,
        "pathology": "Karsinoma sel basal invasif lokal yang berasal dari lapisan sel basal epidermis; destruktif terhadap jaringan lokal namun jarang bermetastasis jauh.",
        "kemenkes_triage": "🔴 RUJUKAN TERENCANA KE FKRTL: Rujuk ke Sp.DVE untuk evaluasi bedah mikrografi Mohs atau eksisi luas. Jangan digaruk atau diobati secara mandiri.",
        "icd_10": "C44.9"
    },
    "akiec": {
        "code": "akiec",
        "scientific_name": "Actinic Keratosis / Bowen's Disease",
        "indonesian_name": "Keratosis Aktinik (Lesi Pra-Kanker / Morbus Bowen)",
        "risk_level": LesionRiskLevel.MODERATE,
        "is_malignant": False,
        "pathology": "Displasia intraepidermal keratinosit akibat paparan radiasi ultraviolet kumulatif jangka panjang; berpotensi bertransformasi menjadi Karsinoma Sel Skuamosa (SCC).",
        "kemenkes_triage": "🟡 KONTROL DALAM 1-2 MINGGU: Kunjungi dokter umum di Puskesmas atau Sp.DVE. Anjuran terapi krioterapi / topikal 5-FU, serta kewajiban memakai tabir surya SPF 50+ dan pakaian pelindung UV.",
        "icd_10": "L57.0"
    },
    "bkl": {
        "code": "bkl",
        "scientific_name": "Benign Keratosis (Seborrheic Keratosis)",
        "indonesian_name": "Keratosis Seboroik (Pertumbuhan Kulit Jinak)",
        "risk_level": LesionRiskLevel.LOW,
        "is_malignant": False,
        "pathology": "Tumor epitelial jinak berpigmen yang lazim timbul seiring pertambahan usia (stuck-on appearance).",
        "kemenkes_triage": "🟢 AMAN / OBSERVASI MANDIRI: Lesi bersifat jinak dan tidak berbahaya. Lakukan pemantauan berkala mandiri. Konsultasi ke dokter jika timbul rasa gatal ekstrem, perdarahan akibat trauma pakaian, atau lesi bertambah besar secara cepat.",
        "icd_10": "L82.1"
    },
    "nv": {
        "code": "nv",
        "scientific_name": "Melanocytic Nevi",
        "indonesian_name": "Tahi Lalat Jinak (Nevus Melanositik)",
        "risk_level": LesionRiskLevel.LOW,
        "is_malignant": False,
        "pathology": "Proliferasi melanosit jinak terorganisir yang stabil, berpigmen homogen, dan berbatas tegas.",
        "kemenkes_triage": "🟢 AMAN / PEMANTAUAN RUTIN: Nevus jinak normal. Lakukan pemeriksaan mandiri setiap 1-3 bulan menggunakan metode ABCDE. Segera periksakan jika mengalami perubahan warna mendadak atau tepi menjadi bergerigi.",
        "icd_10": "D22.9"
    },
    "df": {
        "code": "df",
        "scientific_name": "Dermatofibroma",
        "indonesian_name": "Dermatofibroma (Nodul Jinak Dermis)",
        "risk_level": LesionRiskLevel.LOW,
        "is_malignant": False,
        "pathology": "Proliferasi jinak fibroblas dan histiosit pada lapisan dermis kulit; sering muncul pasca gigitan serangga atau trauma ringan.",
        "kemenkes_triage": "🟢 AMAN: Nodul jinak jaringan ikat. Tidak memerlukan tindakan medis invasif kecuali menimbulkan ketidaknyamanan kosmetik atau nyeri tekan.",
        "icd_10": "D23.9"
    },
    "vasc": {
        "code": "vasc",
        "scientific_name": "Vascular Lesions",
        "indonesian_name": "Kelainan Vaskular (Hemangioma / Cherry Angioma)",
        "risk_level": LesionRiskLevel.LOW,
        "is_malignant": False,
        "pathology": "Proliferasi atau ektasia pembuluh darah kapiler jinak pada kulit.",
        "kemenkes_triage": "🟢 AMAN: Lesi vaskular jinak. Hindari menggaruk lesi agar tidak timbul perdarahan berulang. Hubungi faskes jika terjadi perdarahan yang sulit berhenti.",
        "icd_10": "D18.0"
    }
}

def evaluate_abcde_risk(
    asymmetry_score: float,
    border_index: float,
    color_count: int,
    detected_colors: List[str],
    diameter_mm: float,
    evolving_signs: bool,
    clinical_notes: str = ""
) -> Tuple[LesionRiskLevel, ABCDEAssessment]:
    """
    Evaluasi sistematis kriteria ABCDE dermatologi:
    - A: Asymmetry score > 0.35 -> Asimetris
    - B: Border index > 1.4 -> Tepi ireguler / bergerigi
    - C: Color count >= 3 palet warna -> Multi-warna mencurigakan
    - D: Diameter > 6.0 mm -> Diameter mencurigakan
    - E: Evolving -> Adanya riwayat pembesaran / keluhan
    """
    asymmetry_flag = asymmetry_score > 0.35
    border_flag = border_index > 1.40
    color_flag = color_count >= 3
    diameter_flag = diameter_mm > 6.0

    positive_flags = sum([asymmetry_flag, border_flag, color_flag, diameter_flag, evolving_signs])

    if evolving_signs and (asymmetry_flag or border_flag or color_flag):
        risk_level = LesionRiskLevel.HIGH
    elif positive_flags >= 3:
        risk_level = LesionRiskLevel.HIGH
    elif positive_flags >= 1:
        risk_level = LesionRiskLevel.MODERATE
    else:
        risk_level = LesionRiskLevel.LOW

    notes = clinical_notes or (
        f"Evaluasi ABCDE: {positive_flags}/5 kriteria positif "
        f"(A: {'Positif' if asymmetry_flag else 'Negatif'}, "
        f"B: {'Positif' if border_flag else 'Negatif'}, "
        f"C: {'Positif' if color_flag else 'Negatif'}, "
        f"D: {'Positif' if diameter_flag else 'Negatif'}, "
        f"E: {'Positif' if evolving_signs else 'Negatif'})."
    )

    assessment = ABCDEAssessment(
        asymmetry_detected=asymmetry_flag,
        asymmetry_score=asymmetry_score,
        border_irregular=border_flag,
        border_irregularity_index=border_index,
        color_variation_count=color_count,
        detected_colors=detected_colors,
        estimated_diameter_mm=diameter_mm,
        evolving_signs=evolving_signs,
        clinical_notes=notes
    )

    return risk_level, assessment
