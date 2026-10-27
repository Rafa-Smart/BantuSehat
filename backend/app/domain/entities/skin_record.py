from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional, Tuple

class LesionRiskLevel(str, Enum):
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"

@dataclass(frozen=True)
class ABCDEAssessment:
    """Evaluasi morfologi lesi kulit sesuai standar kriteria ABCDE PERDOSKI & Kemenkes RI."""
    asymmetry_detected: bool
    asymmetry_score: float               # Rentang 0.0 - 1.0 (Skor > 0.35 = Asimetris)
    border_irregular: bool
    border_irregularity_index: float     # Indeks ketidakteraturan tepi (> 1.4 = Ireguler)
    color_variation_count: int           # Jumlah variasi warna terdeteksi (>= 3 warna = Curiga)
    detected_colors: List[str]           # misal: ['black', 'dark brown', 'tan']
    estimated_diameter_mm: float         # Ukuran estimasi (> 6.0 mm = Curiga)
    evolving_signs: bool                 # Riwayat perubahan ukuran/bentuk/gatal/perdarahan
    clinical_notes: str

@dataclass(frozen=True)
class GradCAMArtifact:
    """Hasil visualisasi Explainable AI (Grad-CAM) berupa heatmap overlay."""
    heatmap_bytes: bytes                 # Citra PNG hasil blending heatmap Jet Colormap
    focal_box: Tuple[int, int, int, int] # (ymin, xmin, ymax, xmax) area lesi yang disorot
    intensity_score: float               # Intensitas aktivasi maksimal (0.0 - 1.0)
    colormap_type: str = "jet"

@dataclass(frozen=True)
class SkinScanRecord:
    """Entitas persistensi riwayat skrining lesi kulit (public.skin_records)."""
    user_id: str
    predicted_class: str                 # misal: 'Melanoma (mel)', 'Basal Cell Carcinoma (bcc)'
    confidence: float                    # 0.0000 - 1.0000
    risk_level: LesionRiskLevel          # 'low', 'moderate', 'high'
    id: Optional[str] = None
    consultation_id: Optional[str] = None
    image_path: Optional[str] = None     # Path di private storage bucket 'medical-scans'
    gradcam_path: Optional[str] = None   # Path visualisasi Grad-CAM di storage
    created_at: Optional[str] = None

@dataclass(frozen=True)
class SkinAnalysisResult:
    """Hasil agregasi lengkap analisis lesi kulit DermaScan."""
    record: SkinScanRecord
    abcde: ABCDEAssessment
    gradcam: GradCAMArtifact
    kemenkes_triage_guideline: str
    medical_disclaimer: str
    raw_image_url: Optional[str] = None
    gradcam_image_url: Optional[str] = None
