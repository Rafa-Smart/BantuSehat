from dataclasses import dataclass, field
from enum import Enum
from typing import List, Optional

class ReminderType(str, Enum):
    MEDICATION = "medication"
    WOUND_CARE = "wound_care"

class AdherenceAction(str, Enum):
    TAKEN = "taken"
    SNOOZED = "snoozed"
    SKIPPED = "skipped"

class ReminderSource(str, Enum):
    TRIAGE_CHAT = "triage_chat"
    WOUND_SCAN = "wound_scan"
    MANUAL = "manual"

@dataclass(frozen=True)
class PatientReminder:
    id: str
    patient_id: str
    title: str
    reminder_type: ReminderType
    dosage_instructions: Optional[str]
    scheduled_times: List[str]
    start_date: str
    is_active: bool = True
    end_date: Optional[str] = None
    source: ReminderSource = ReminderSource.MANUAL
    created_at: Optional[str] = None
    updated_at: Optional[str] = None

@dataclass(frozen=True)
class PatientAdherenceLog:
    id: str
    reminder_id: str
    patient_id: str
    scheduled_time: str
    recorded_at: str
    action: AdherenceAction
    created_at: Optional[str] = None
