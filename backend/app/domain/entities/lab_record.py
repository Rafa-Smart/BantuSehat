from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional

class LabValueStatus(str, Enum):
    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"
    PANIC = "panic"  # Nilai kritis gawat darurat (Kemenkes)

@dataclass(frozen=True)
class LabTestItem:
    """Entitas satu baris hasil pemeriksaan tes laboratorium darah."""
    test_name: str
    loinc_code: str
    extracted_value: float
    unit: str
    ref_min: float
    ref_max: float
    status: LabValueStatus
    is_panic: bool = False
    original_line: Optional[str] = None
    description: Optional[str] = field(default=None, repr=False)
    reference_source: Optional[str] = field(default=None, repr=False)

@dataclass(frozen=True)
class LabReportedPercentage:
    test_name: str
    value: float

@dataclass(frozen=True)
class LabAnalysisResult:
    """Hasil agregasi analisis lembar laboratorium darah."""
    user_id: str
    consultation_id: Optional[str]
    items: List[LabTestItem]
    total_tests: int
    abnormal_count: int
    panic_count: int
    clinical_summary: str
    has_panic_alert: bool = False
    id: Optional[str] = None
    created_at: Optional[str] = None
