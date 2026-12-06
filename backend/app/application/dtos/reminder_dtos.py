from dataclasses import dataclass, field
from datetime import date
from typing import Any, List, Optional


@dataclass
class ReminderItemDTO:
    id: str
    title: str
    reminder_type: str = "medication"
    dosage_instructions: Optional[str] = None
    scheduled_times: List[str] = field(default_factory=list)
    start_date: str = ""
    end_date: Optional[str] = None
    is_active: bool = True
    source: str = "manual"
    updated_at: Optional[str] = None


@dataclass
class AdherenceLogItemDTO:
    id: str
    reminder_id: str
    scheduled_time: str
    recorded_at: str
    scheduled_date: Optional[date] = None
    action: str = "taken"


@dataclass
class ReminderSyncBatchInput:
    reminders: List[ReminderItemDTO] = field(default_factory=list)
    adherence_logs: List[AdherenceLogItemDTO] = field(default_factory=list)
    last_synced_at: Optional[str] = None


@dataclass
class ReminderSyncOutput:
    status: str
    synced_reminders_count: int
    synced_logs_count: int
    active_reminders: List[ReminderItemDTO] = field(default_factory=list)
    dose_states: List[dict[str, Any]] = field(default_factory=list)
    server_time: str = ""
