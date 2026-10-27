from abc import ABC, abstractmethod
from typing import Dict, Any, Tuple
from app.domain.entities.skin_record import LesionRiskLevel

class BaseSkinClassifierGateway(ABC):
    """Kontrak antarmuka inferensi citra lesi kulit dan lokalisasi fitur visual (Grad-CAM)."""

    @abstractmethod
    async def classify_and_locate(
        self, image_bytes: bytes
    ) -> Tuple[str, float, LesionRiskLevel, Tuple[int, int, int, int], Dict[str, Any]]:
        """
        Menganalisis citra lesi kulit dan mengembalikan:
        - predicted_class: misal 'Melanoma (mel)'
        - confidence: nilai probabilitas (0.0000 - 1.0000)
        - risk_level: LesionRiskLevel ('low', 'moderate', 'high')
        - focal_box: (ymin, xmin, ymax, xmax) koordinat spasial lesi mencurigakan
        - abcde_raw: metadata kriteria morfologi (asymmetry, border, color, diameter, evolving)
        """
        pass
