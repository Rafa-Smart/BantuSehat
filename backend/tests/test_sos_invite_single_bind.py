import asyncio
import unittest
from dataclasses import dataclass, field
from typing import Optional

from app.application.use_cases.manage_emergency_sos import ManageEmergencySosUseCase
from app.domain.entities.patient_profile import EmergencyContactItem
from app.infrastructure.database.supabase_patient_profile_repository import (
    SupabasePatientProfileRepository,
)

USER_ID = "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0"
TOKEN = "abcd1234ef567890"


@dataclass
class _Profile:
    emergency_contacts: list = field(default_factory=list)


class _Repo(SupabasePatientProfileRepository):
    """Repository with the storage calls replaced by an in-memory profile."""

    def __init__(self, contacts):
        self._profile = _Profile(emergency_contacts=contacts)
        self.saved = 0

    def _ready(self) -> None:
        return None

    async def get_medical_profile(self, user_id):
        return self._profile

    async def save_medical_profile(self, profile):
        self.saved += 1
        return profile


def _contact(chat_id: Optional[int]) -> EmergencyContactItem:
    return EmergencyContactItem(
        id="c1", name="Ani", phone="0811", telegram_chat_id=chat_id,
        telegram_username="ani", invite_token=TOKEN,
    )


class InviteSingleBindTests(unittest.TestCase):
    def test_unbound_contact_binds_once(self):
        repo = _Repo([_contact(None)])
        matched = asyncio.run(repo.bind_emergency_contact_by_invite_token(USER_ID, TOKEN, 42, "ani"))
        self.assertIsNotNone(matched)
        self.assertEqual(matched.telegram_chat_id, 42)
        self.assertEqual(repo.saved, 1)

    def test_bound_contact_cannot_be_rebound_to_another_chat(self):
        repo = _Repo([_contact(42)])
        matched = asyncio.run(repo.bind_emergency_contact_by_invite_token(USER_ID, TOKEN, 99, "attacker"))
        self.assertIsNone(matched)
        self.assertEqual(repo.saved, 0)
        self.assertEqual(repo._profile.emergency_contacts[0].telegram_chat_id, 42)

    def test_same_chat_can_repeat_the_start_command(self):
        repo = _Repo([_contact(42)])
        matched = asyncio.run(repo.bind_emergency_contact_by_invite_token(USER_ID, TOKEN, 42, "ani2"))
        self.assertIsNotNone(matched)
        self.assertEqual(matched.telegram_username, "ani2")


class _LookupOnlyRepo:
    async def lookup_telegram_by_phone(self, phone):
        return {"found": False}


class PhoneChangeRotatesInviteTests(unittest.TestCase):
    def test_changed_phone_gets_a_new_invite_token_and_drops_the_chat(self):
        use_case = ManageEmergencySosUseCase.__new__(ManageEmergencySosUseCase)
        use_case._profile_repo = _LookupOnlyRepo()
        contact = asyncio.run(use_case._build_contact(
            {"id": "c1", "name": "Ani", "phone": "0899999", "invite_token": TOKEN},
            {"c1": _contact(42)},
        ))
        self.assertNotEqual(contact.invite_token, TOKEN)
        self.assertIsNone(contact.telegram_chat_id)

    def test_unchanged_phone_keeps_the_invite_token(self):
        use_case = ManageEmergencySosUseCase.__new__(ManageEmergencySosUseCase)
        use_case._profile_repo = _LookupOnlyRepo()
        existing = _contact(42)
        contact = asyncio.run(use_case._build_contact(
            {"id": "c1", "name": "Ani", "phone": "0811"},
            {"c1": existing},
        ))
        self.assertEqual(contact.invite_token, TOKEN)
        self.assertEqual(contact.telegram_chat_id, 42)


if __name__ == "__main__":
    unittest.main()
