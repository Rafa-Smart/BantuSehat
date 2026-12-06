"""Domain entity for patient medical & identity profile."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from typing import Optional


@dataclass
class PatientMedicalProfile:
    user_id: str
    full_name: str = ""
    birth_date: Optional[str] = None
    gender: Optional[str] = None
    address: Optional[str] = None
    phone: Optional[str] = None
    emergency_contact: Optional[str] = None
    allergies: list[str] = field(default_factory=list)
    chronic_conditions: list[str] = field(default_factory=list)
    regular_medications: list[str] = field(default_factory=list)
    nik: Optional[str] = None
    medical_profile_updated_at: Optional[str] = None
    medical_profile_prompted_at: Optional[str] = None

    def age_years(self, today: Optional[date] = None) -> Optional[int]:
        if not self.birth_date:
            return None
        try:
            dob = date.fromisoformat(self.birth_date)
        except ValueError:
            return None
        ref = today or date.today()
        years = ref.year - dob.year - ((ref.month, ref.day) < (dob.month, dob.day))
        return max(0, years)

    def masked_nik(self) -> Optional[str]:
        if not self.nik:
            return None
        clean = self.nik.strip()
        if len(clean) < 8:
            return "*" * len(clean)
        return f"{clean[:4]}{'*' * (len(clean) - 8)}{clean[-4:]}"

    def needs_onboarding(self) -> bool:
        if self.medical_profile_prompted_at or self.medical_profile_updated_at:
            return False
        has_any_core = any([
            bool(self.full_name.strip()),
            bool(self.birth_date),
            bool(self.gender),
            bool(self.address),
            bool(self.phone),
            bool(self.emergency_contact),
            bool(self.allergies),
            bool(self.chronic_conditions),
            bool(self.regular_medications),
            bool(self.nik),
        ])
        return not has_any_core
