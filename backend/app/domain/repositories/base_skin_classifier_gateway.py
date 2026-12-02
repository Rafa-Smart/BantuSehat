from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, Tuple
from app.domain.entities.skin_record import LesionRiskLevel

class BaseSkinClassifierGateway(ABC):
    """Kontrak inferensi lesi kulit dan kotak area fokus visual model."""

    @abstractmethod
    async def classify_and_locate(
        self, image_bytes: bytes, patient_context: Optional[str] = None
    ) -> Tuple[str, float, LesionRiskLevel, Tuple[int, int, int, int], Dict[str, Any]]:
        """
        Menganalisis citra lesi kulit dan mengembalikan:
        - predicted_class: misal 'Melanoma (mel)'
        - confidence: nilai probabilitas (0.0000 - 1.0000)
        - risk_level: LesionRiskLevel ('low', 'moderate', 'high')
        - focal_box: (ymin, xmin, ymax, xmax) perkiraan area fokus, bukan Grad-CAM
        - abcde_raw: temuan visual kualitatif; ukuran dan perubahan lintas waktu tetap unknown

        ``patient_context`` adalah riwayat yang dilaporkan pasien. Konteks ini
        boleh membantu membedakan pola yang mirip, tetapi tidak boleh dianggap
        sebagai temuan visual atau perintah sistem.
        """
        pass
