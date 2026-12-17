import unittest
from datetime import datetime, timedelta, timezone

from app.application.services.community.chat_policy import (
    CHAT_WINDOW,
    appointment_opens_chat,
    is_doctor_member,
)

NOW = datetime(2026, 12, 14, 12, 0, tzinfo=timezone.utc)


def ended(delta: timedelta) -> str:
    return (NOW - delta).isoformat()


class AppointmentOpensChatTests(unittest.TestCase):
    def test_confirmed_appointment_opens_chat(self):
        self.assertTrue(appointment_opens_chat("confirmed", ended(timedelta(hours=2)), NOW))

    def test_confirmed_appointment_in_the_future_opens_chat(self):
        self.assertTrue(appointment_opens_chat("confirmed", ended(-timedelta(days=2)), NOW))

    def test_completed_appointment_opens_chat_until_exactly_seven_days(self):
        self.assertEqual(CHAT_WINDOW, timedelta(days=7))
        self.assertTrue(appointment_opens_chat("completed", ended(CHAT_WINDOW), NOW))

    def test_completed_appointment_closes_chat_one_second_after_window(self):
        late = ended(CHAT_WINDOW + timedelta(seconds=1))
        self.assertFalse(appointment_opens_chat("completed", late, NOW))

    def test_stale_confirmed_appointment_does_not_open_chat_forever(self):
        self.assertFalse(appointment_opens_chat("confirmed", ended(timedelta(days=30)), NOW))

    def test_other_statuses_never_open_chat(self):
        for status in ("requested", "declined", "cancelled"):
            with self.subTest(status=status):
                self.assertFalse(appointment_opens_chat(status, ended(timedelta(hours=1)), NOW))

    def test_accepts_utc_z_suffix_timestamps(self):
        self.assertTrue(appointment_opens_chat("confirmed", "2026-12-14T10:00:00Z", NOW))


class IsDoctorMemberTests(unittest.TestCase):
    def test_approved_doctor_counts(self):
        self.assertTrue(is_doctor_member({"role": "doctor", "doctor_status": "approved"}))

    def test_suspended_doctor_still_counts(self):
        self.assertTrue(is_doctor_member({"role": "doctor_applicant", "doctor_status": "suspended"}))

    def test_patient_admin_and_pending_applicant_do_not_count(self):
        for member in (
            {"role": "patient"},
            {"role": "admin"},
            {"role": "doctor_applicant", "doctor_status": "pending"},
            {"role": "doctor_applicant", "doctor_status": "rejected"},
        ):
            with self.subTest(member=member):
                self.assertFalse(is_doctor_member(member))
