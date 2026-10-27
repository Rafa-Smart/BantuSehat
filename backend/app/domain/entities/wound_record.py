from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional, Dict, Any

class WoundHealingPhase(str, Enum):
    INFLAMMATORY = "inflammatory"      # Fase 1: Peradangan & hemostasis (Hari 1-5)
    PROLIFERATIVE = "proliferative"    # Fase 2: Granulasi & epitelisasi (Hari 5-21)
    MATURATION = "maturation"          # Fase 3: Remodeling jaringan parut (Minggu 3+)

@dataclass(frozen=True)
class FirstAidStep:
    """Langkah terstruktur pertolongan pertama pada luka."""
    step_number: int
    title: str
    instruction: str
    warning: Optional[str] = None
    is_do_not: bool = False             # True jika instruksi larangan keras (anti-mitos)

@dataclass(frozen=True)
class WoundScanRecord:
    """Entitas persistensi riwayat luka (tabel public.wound_records)."""
    user_id: str
    wound_type: str                     # 'Luka Bakar Derajat 2', 'Luka Sayat Superficial', dll.
    healing_phase: WoundHealingPhase
    estimated_healing_min_days: int
    estimated_healing_max_days: int
    infection_signs: bool = False
    first_aid_steps: List[Dict[str, Any]] = field(default_factory=list)
    id: Optional[str] = None
    consultation_id: Optional[str] = None
    image_path: Optional[str] = None
    created_at: Optional[str] = None

@dataclass(frozen=True)
class WoundAnalysisResult:
    """Hasil agregasi analisis klinis luka dan panduan perawatan medis."""
    record: WoundScanRecord
    tetanus_risk: bool
    emergency_level: str                # 'green', 'yellow', 'red'
    clinical_summary: str
    steps: List[FirstAidStep]
    anti_myth_warnings: List[str]
    medical_disclaimer: str
    raw_image_url: Optional[str] = None
