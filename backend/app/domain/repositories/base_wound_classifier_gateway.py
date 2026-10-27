from abc import ABC, abstractmethod
from typing import Dict, Any, Tuple
from app.domain.entities.wound_record import WoundHealingPhase

class BaseWoundClassifierGateway(ABC):
    """Kontrak antarmuka inferensi penglihatan medis untuk klasifikasi luka."""

    @abstractmethod
    async def classify_wound(
        self, image_bytes: bytes
    ) -> Tuple[str, WoundHealingPhase, int, int, bool, bool, Dict[str, Any]]:
        """
        Menganalisis foto luka dan mengembalikan:
        - wound_type: misal 'Luka Bakar Derajat 2', 'Luka Sayat Superficial'
        - healing_phase: WoundHealingPhase ('inflammatory', 'proliferative', 'maturation')
        - min_days: estimasi hari penyembuhan minimum
        - max_days: estimasi hari penyembuhan maksimum
        - infection_signs: bool (adanya eksudat purulen / pus / kemerahan meluas)
        - tetanus_risk: bool (apakah terdapat risiko infeksi Clostridium tetani)
        - raw_metadata: dictionary metadata tambahan dari model penglihatan
        """
        pass
