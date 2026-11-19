from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional

class TriageUrgency(str, Enum):
    UNKNOWN = "unknown"  # Belum cukup informasi untuk menentukan tingkat urgensi
    GREEN = "green"      # Kondisi ringan / edukasi & penanganan mandiri
    YELLOW = "yellow"    # Butuh evaluasi dokter FKTP / Puskesmas dalam 24 jam
    RED = "red"          # Gawat Darurat (Red Flag: Hubungi Ambulans 119)

@dataclass(frozen=True)
class TriageFinding:
    chief_complaint: str
    urgency: TriageUrgency
    is_emergency: bool
    emergency_instruction: Optional[str] = None
    cited_guidelines: List[str] = field(default_factory=list)
    recommended_action: str = ""
    duration_days: Optional[int] = None
    pain_scale: Optional[int] = None

    def is_red_flag(self) -> bool:
        return self.urgency == TriageUrgency.RED or self.is_emergency
