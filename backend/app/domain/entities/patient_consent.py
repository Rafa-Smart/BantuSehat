from dataclasses import dataclass


PATIENT_PRIVACY_NOTICE_VERSION = "2026-11-11-v2"


@dataclass(frozen=True)
class PatientConsent:
    notice_version: str
    accepted_at: str

