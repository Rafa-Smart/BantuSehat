from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional, Tuple

class LesionRiskLevel(str, Enum):
    UNKNOWN = "unknown"
    LOW = "low"
    MODERATE = "moderate"
    HIGH = "high"

@dataclass(frozen=True)
class ABCDEAssessment:
    """Evaluasi morfologi lesi kulit sesuai standar kriteria ABCDE PERDOSKI & Kemenkes RI."""
    asymmetry_detected: bool
    border_irregular: bool
    color_variation_count: int           # Jumlah variasi warna terdeteksi (>= 3 warna = Curiga)
    detected_colors: List[str]           # misal: ['black', 'dark brown', 'tan']
    estimated_diameter_mm: Optional[float]  # Unknown without a scale reference.
    evolving_signs: Optional[bool]          # Unknown without longitudinal history.
    clinical_notes: str

@dataclass(frozen=True)
class FocusOverlayArtifact:
    """Anotasi kotak perkiraan fokus model; tidak menjelaskan alasan prediksi."""
    image_bytes: bytes
    focal_box: Tuple[int, int, int, int] # (ymin, xmin, ymax, xmax) area yang ditandai
    visualization_type: str = "approximate_focus_box"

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
    focus_overlay_path: Optional[str] = None
    gradcam_path: Optional[str] = None   # Legacy column; not an actual Grad-CAM artifact
    created_at: Optional[str] = None

@dataclass(frozen=True)
class SkinAnalysisResult:
    """Hasil agregasi lengkap analisis lesi kulit DermaScan."""
    record: SkinScanRecord
    abcde: ABCDEAssessment
    focus_overlay: FocusOverlayArtifact
    kemenkes_triage_guideline: str
    medical_disclaimer: str
    raw_image_url: Optional[str] = None
    focus_overlay_url: Optional[str] = None
