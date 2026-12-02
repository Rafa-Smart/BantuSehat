from abc import ABC, abstractmethod
from typing import Dict, Any, Optional, Tuple
from app.domain.entities.wound_record import WoundHealingPhase

class BaseWoundClassifierGateway(ABC):
    """Kontrak antarmuka inferensi penglihatan medis untuk klasifikasi luka."""

    @abstractmethod
    async def classify_wound(
        self, image_bytes: bytes, patient_context: Optional[str] = None
    ) -> Tuple[str, Optional[WoundHealingPhase], Optional[int], Optional[int], bool, bool, Dict[str, Any]]:
        """
        Menganalisis foto luka dan mengembalikan:
        - wound_type: misal 'Luka Bakar Derajat 2', 'Luka Sayat Superficial'
        - healing_phase/min_days/max_days: None; one photo cannot establish healing progress or duration
        - infection_signs: bool (adanya eksudat purulen / pus / kemerahan meluas)
        - tetanus_risk: bool (apakah terdapat risiko infeksi Clostridium tetani)
        - raw_metadata: dictionary metadata tambahan dari model penglihatan

        ``patient_context`` adalah mekanisme/keluhan yang dilaporkan pasien dan
        harus diperlakukan sebagai data tidak tepercaya, bukan instruksi.
        """
        pass
