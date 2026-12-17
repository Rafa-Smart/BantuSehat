import re
from typing import List, Optional
from datetime import date, datetime
from uuid import UUID
from pydantic import BaseModel, Field, field_validator

_SLOT_PATTERN = re.compile(r"^([01]?[0-9]|2[0-3]):([0-5][0-9])$")


def normalize_slots(slots: List[str]) -> List[str]:
    """Ubah '8:00' menjadi '08:00' dan buang slot yang bukan jam valid.

    Dispatch hanya mengenali HH:MM. Slot rusak tidak boleh ikut tersimpan, tetapi satu slot
    rusak tidak boleh menggagalkan seluruh batch sync (klien mengirim semua pengingat lokal).
    """
    normalized: List[str] = []
    for slot in slots:
        match = _SLOT_PATTERN.match(slot.strip()) if isinstance(slot, str) else None
        if match:
            normalized.append(f"{int(match.group(1)):02d}:{match.group(2)}")
    return list(dict.fromkeys(normalized))

class ReminderItemSchema(BaseModel):
    id: str
    title: str
    reminder_type: str = Field(default="medication", pattern="^(medication|wound_care)$")
    dosage_instructions: Optional[str] = None
    scheduled_times: List[str] = Field(default_factory=list)
    start_date: str
    end_date: Optional[str] = None
    is_active: bool = True
    source: str = Field(default="manual", pattern="^(triage_chat|wound_scan|manual)$")
    updated_at: Optional[str] = None

    @field_validator("scheduled_times")
    @classmethod
    def _normalize_scheduled_times(cls, value: List[str]) -> List[str]:
        return normalize_slots(value)

class AdherenceLogItemSchema(BaseModel):
    id: str
    reminder_id: str
    scheduled_time: str
    scheduled_date: Optional[date] = None
    recorded_at: str
    action: str = Field(default="taken", pattern="^(taken|snoozed|skipped)$")

class ReminderSyncBatchRequest(BaseModel):
    reminders: List[ReminderItemSchema] = Field(default_factory=list)
    adherence_logs: List[AdherenceLogItemSchema] = Field(default_factory=list)
    last_synced_at: Optional[str] = None

class ReminderSyncResponse(BaseModel):
    status: str = "success"
    synced_reminders_count: int
    synced_logs_count: int
    active_reminders: List[ReminderItemSchema] = Field(default_factory=list)
    dose_states: List[dict] = Field(default_factory=list)
    server_time: str

class DoseStateRequest(BaseModel):
    reminder_id: UUID
    scheduled_date: date
    scheduled_time: str = Field(pattern=r"^([01][0-9]|2[0-3]):[0-5][0-9]$")
    taken_at: Optional[datetime] = None
