"""Scenario harness for ManageEmergencySosUseCase and SyncPatientRemindersUseCase (Task 11).

The SOS alert HTML is pinned byte-for-byte through the recorded `send_message` text (names and
messages carry `<`, `&` and quotes, so whatever escaping happens is pinned as-is). Profiles saved
by the use case are pinned through their dataclass repr at save time. uuid4/token_hex and the
clock are deterministic (see task11_support).
"""

import copy
from datetime import date

from app.application.dtos.reminder_dtos import AdherenceLogItemDTO, ReminderItemDTO, ReminderSyncBatchInput
from app.application.use_cases.manage_emergency_sos import ManageEmergencySosUseCase
from app.application.use_cases.sync_patient_reminders import SyncPatientRemindersUseCase
from app.domain.entities.patient_profile import EmergencyContactItem, EmergencySosSettings, PatientMedicalProfile
from app.domain.entities.patient_reminder import PatientReminder, ReminderSource, ReminderType
from task11_support import Recorder, run
from telegram_harness import FakeBot

UID = "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0"


class FakeSosRepo:
    def __init__(self, rec, profile=None, lookups=None, bind=None):
        self.rec = rec
        self.profile = copy.deepcopy(profile)
        self.lookups = copy.deepcopy(lookups or {})
        self.bind = bind

    async def get_medical_profile(self, user_id):
        self.rec.log("repo", "get_medical_profile", user_id)
        return copy.deepcopy(self.profile)

    async def save_medical_profile(self, profile):
        self.rec.log("repo", "save_medical_profile", profile)
        self.profile = copy.deepcopy(profile)
        return profile

    async def lookup_telegram_by_phone(self, phone):
        self.rec.log("repo", "lookup_telegram_by_phone", phone)
        return copy.deepcopy(self.lookups.get(phone, {"found": False}))

    async def bind_emergency_contact_by_invite_token(self, user_id, invite_token, chat_id, username):
        self.rec.log("repo", "bind_emergency_contact_by_invite_token", user_id, invite_token, chat_id, username)
        return copy.deepcopy(self.bind)


C_LINKED = EmergencyContactItem(id="c1", name='Ibu <Ani> & "Siti"', relationship="ibu", phone="081111",
                                telegram_chat_id=5001, telegram_username="ani", enabled_for_sos=True, invite_token="inv1")
C_OFF = EmergencyContactItem(id="c2", name="Off", phone="082222", telegram_chat_id=5002, enabled_for_sos=False)
C_UNLINKED = EmergencyContactItem(id="c3", name="Unlinked", phone="083333", telegram_chat_id=None, enabled_for_sos=True)
C_LINKED2 = EmergencyContactItem(id="c4", name="Adik's", relationship="", phone=None, telegram_chat_id=5004,
                                 enabled_for_sos=True, invite_token=None)


def profile(**kw):
    base = dict(user_id=UID, full_name="Budi <Santoso> & 'Rekan' \"X\"",
                emergency_contacts=[C_LINKED, C_OFF, C_UNLINKED, C_LINKED2],
                sos_settings=EmergencySosSettings(message_template="Tolong <saya> & \"cepat\"", include_location=True))
    base.update(kw)
    return PatientMedicalProfile(**base)


def _sos(call, *, prof=None, configured=True, identity=None, sends=None, lookups=None, bind=None):
    def scenario():
        rec = Recorder()
        uc = ManageEmergencySosUseCase(FakeSosRepo(rec, prof, lookups, bind),
                                       FakeBot(rec, configured=configured, identity=identity, sends=sends))
        return run(lambda: call(uc), rec)
    return scenario


LOC = dict(latitude=-6.2087634, longitude=106.845599, accuracy_meters=12.5)

TRIGGER_CASES = {
    "bot_not_configured": _sos(lambda uc: uc.trigger_sos_alert(UID), prof=profile(), configured=False),
    "no_profile": _sos(lambda uc: uc.trigger_sos_alert(UID)),
    "no_active_linked": _sos(lambda uc: uc.trigger_sos_alert(UID), prof=profile(emergency_contacts=[C_OFF, C_UNLINKED])),
    "manual_template_with_location": _sos(lambda uc: uc.trigger_sos_alert(UID, **LOC), prof=profile()),
    "crisis_custom_message": _sos(lambda uc: uc.trigger_sos_alert(
        UID, "crisis_chat", "  Saya <takut> & \"sendiri\" 'sekali'  ", **LOC), prof=profile()),
    "unknown_source_label_is_manual": _sos(lambda uc: uc.trigger_sos_alert(UID, "other", latitude=1.0, longitude=2.0),
                                           prof=profile()),
    "accuracy_zero_and_rounding": _sos(lambda uc: uc.trigger_sos_alert(UID, latitude=0.0, longitude=0.0, accuracy_meters=0.0),
                                       prof=profile()),
    "accuracy_half_rounds_even": _sos(lambda uc: uc.trigger_sos_alert(UID, latitude=-1.5, longitude=2.5, accuracy_meters=2.5),
                                      prof=profile()),
    "location_disabled": _sos(lambda uc: uc.trigger_sos_alert(UID, **LOC), prof=profile(
        sos_settings=EmergencySosSettings(message_template="", include_location=False))),
    "latitude_missing": _sos(lambda uc: uc.trigger_sos_alert(UID, longitude=106.8), prof=profile()),
    "empty_name_and_none_settings": _sos(lambda uc: uc.trigger_sos_alert(UID, custom_message="   "),
                                         prof=profile(full_name="  ", sos_settings=None)),
    "send_message_fails_first": _sos(lambda uc: uc.trigger_sos_alert(UID, **LOC), prof=profile(),
                                     sends=[RuntimeError("chat <blocked> & gone")]),
    "send_location_fails": _sos(lambda uc: uc.trigger_sos_alert(UID, **LOC), prof=profile(),
                                sends=[{"ok": True}, ValueError("loc fail")]),
    "all_fail": _sos(lambda uc: uc.trigger_sos_alert(UID), prof=profile(),
                     sends=[RuntimeError("a"), RuntimeError("b")]),
}

PAYLOAD = [
    {"id": "c1", "name": "  Ibu Ani  ", "phone": " 081111 ", "relation": " ibu ", "is_active": True},
    {"id": "c2", "name": "Off", "phone": "089999", "relationship": "kakak", "enabled_for_sos": False},
    {"name": "Baru", "phone": "084444", "invite_token": "  given  "},
    {"id": "c4", "name": "Adik", "phone": "085555", "is_active": 0},
]

UPSERT_CASES = {
    "new_profile_no_contacts_no_settings": _sos(lambda uc: uc.upsert_contacts_and_settings(UID, [])),
    "new_profile_with_lookup": _sos(lambda uc: uc.upsert_contacts_and_settings(UID, [{"name": "A", "phone": "0812"}]),
                                    lookups={"0812": {"found": True, "telegram_chat_id": "7007", "telegram_username": "a_tg"}}),
    "lookup_found_without_chat": _sos(lambda uc: uc.upsert_contacts_and_settings(UID, [{"name": "A", "phone": "0812"}]),
                                      lookups={"0812": {"found": True, "telegram_chat_id": None, "telegram_username": "x"}}),
    "existing_profile_mixed": _sos(lambda uc: uc.upsert_contacts_and_settings(UID, PAYLOAD, {
        "message_template": "  Bantu <aku>  ", "include_location": False, "auto_alert_on_crisis_chat": 0}),
        prof=profile(), lookups={"084444": {"found": True, "telegram_chat_id": 8004, "telegram_username": "baru"}}),
    "settings_empty_template_defaults": _sos(lambda uc: uc.upsert_contacts_and_settings(UID, [], {}), prof=profile()),
    "missing_name_rejected": _sos(lambda uc: uc.upsert_contacts_and_settings(UID, [{"name": " ", "phone": "1"}]),
                                  prof=profile()),
    "missing_phone_rejected_after_first": _sos(lambda uc: uc.upsert_contacts_and_settings(
        UID, [{"name": "A", "phone": "0812"}, {"name": "B", "phone": None}]), prof=profile()),
    "bot_identity_error_and_unconfigured": _sos(lambda uc: uc.upsert_contacts_and_settings(UID, [{"id": "c1", "name": "A", "phone": "081111"}]),
                                                prof=profile(), identity=RuntimeError("down")),
    "bot_not_configured": _sos(lambda uc: uc.upsert_contacts_and_settings(UID, [{"id": "c1", "name": "A", "phone": "081111"}]),
                               prof=profile(), configured=False),
    "bad_user_id_no_invite_link": _sos(lambda uc: uc.upsert_contacts_and_settings("not-a-uuid", [{"name": "A", "phone": "0812"}])),
}

OTHER_SOS_CASES = {
    "config_no_profile": _sos(lambda uc: uc.get_sos_config(UID)),
    "validate_short_phone": _sos(lambda uc: uc.validate_phone_telegram(UID, " 1234567 ")),
    "validate_found": _sos(lambda uc: uc.validate_phone_telegram(UID, "08123456789"),
                           lookups={"08123456789": {"found": True, "has_account": 1, "telegram_logged_in": True,
                                                    "telegram_username": "x", "full_name": "X"}}),
    "bind_invalid": _sos(lambda uc: uc.bind_invite_start_command("sos_xyz", 1, None)),
    "bind_not_found": _sos(lambda uc: uc.bind_invite_start_command("sos_" + UID.replace("-", "") + "_tok", 9, "u")),
    "bind_ok": _sos(lambda uc: uc.bind_invite_start_command("sos_" + UID.replace("-", "") + "_tok", 9, "u"),
                    prof=profile(), bind=C_LINKED),
}

# --------------------------------------------------------------------------- reminder sync


class FakeReminderRepo:
    def __init__(self, rec, active):
        self.rec = rec
        self.active = active

    async def upsert_reminders(self, patient_id, reminders):
        self.rec.log("reminders", "upsert_reminders", patient_id, reminders)
        return list(reminders)

    async def get_reminder_updated_at(self, patient_id, ids):
        return {}

    async def append_adherence_logs(self, patient_id, logs):
        self.rec.log("reminders", "append_adherence_logs", patient_id, logs)
        return list(logs)[:1]

    async def get_active_reminders(self, patient_id):
        self.rec.log("reminders", "get_active_reminders", patient_id)
        return list(self.active)


class FakeSyncDose:
    def __init__(self, rec):
        self.rec = rec

    async def set_state(self, **kwargs):
        self.rec.log("dose", "set_state", **kwargs)
        return {}

    async def list_states(self, patient_id, since=None):
        self.rec.log("dose", "list_states", patient_id, since)
        return [{"reminder_id": "m1", "status": "taken", "scheduled_date": "2026-12-11"}]


ACTIVE = [
    PatientReminder(id="m1", patient_id="p", title="Obat", reminder_type=ReminderType.MEDICATION, dosage_instructions="1x",
                    scheduled_times=["08:00"], start_date="2026-12-01", source=ReminderSource.TRIAGE_CHAT, updated_at="u1"),
    PatientReminder(id="w1", patient_id="p", title="Luka", reminder_type=ReminderType.WOUND_CARE, dosage_instructions=None,
                    scheduled_times=["07:00"], start_date="2026-12-01", end_date="2026-12-31", is_active=True),
]

REMINDERS = [
    ReminderItemDTO(id="m1", title="  Obat <x>  ", reminder_type="medication", dosage_instructions="1x",
                    scheduled_times=["08:00", "20:00"], start_date="2026-12-01", source="triage_chat", updated_at="2026-12-10T00:00:00Z"),
    ReminderItemDTO(id="w1", title="Luka", reminder_type="wound_care", start_date="2026-12-01", end_date="2026-12-31",
                    is_active=False, source="wound_scan"),
]

LOGS = [
    # explicit scheduled_date
    AdherenceLogItemDTO(id="l1", reminder_id="m1", scheduled_time="08:00:00", recorded_at="2026-12-11T01:05:00Z",
                        scheduled_date=date(2026, 12, 11)),
    # scheduled_time ISO crossing midnight in WIB (UTC date is used, pinned as-is)
    AdherenceLogItemDTO(id="l2", reminder_id="m1", scheduled_time="2026-12-10T17:30:00Z", recorded_at="2026-12-10T17:31:00+00:00"),
    AdherenceLogItemDTO(id="l3", reminder_id="m1", scheduled_time="2026-12-11T08:00:00+07:00", recorded_at="bad"),
    AdherenceLogItemDTO(id="l4", reminder_id="m1", scheduled_time="2026-12-11T08:00", recorded_at="2026-12-11T01:00:00Z", action="snoozed"),
    AdherenceLogItemDTO(id="l5", reminder_id="w1", scheduled_time="2026-12-11T07:00", recorded_at="2026-12-11T00:00:00Z"),
    AdherenceLogItemDTO(id="l6", reminder_id="gone", scheduled_time="2026-12-11T07:00", recorded_at="2026-12-11T00:00:00Z"),
    AdherenceLogItemDTO(id="l7", reminder_id="m1", scheduled_time="not-a-time", recorded_at="2026-12-11T00:00:00Z"),
    AdherenceLogItemDTO(id="l8", reminder_id="m1", scheduled_time="2026-12-11T20:00:00.000Z", recorded_at="2026-12-11T13:00:00.123+00:00", action="taken"),
]


def _sync(batch, *, dose=True, active=ACTIVE):
    def scenario():
        rec = Recorder()
        uc = SyncPatientRemindersUseCase(FakeReminderRepo(rec, active), FakeSyncDose(rec) if dose else None)
        return run(lambda: uc.execute("p", copy.deepcopy(batch)), rec)
    return scenario


SYNC_CASES = {
    "empty_batch": _sync(ReminderSyncBatchInput(), active=[]),
    "empty_batch_no_dose": _sync(ReminderSyncBatchInput(), dose=False, active=[]),
    "full_with_dose": _sync(ReminderSyncBatchInput(reminders=REMINDERS, adherence_logs=LOGS)),
    "full_without_dose": _sync(ReminderSyncBatchInput(reminders=REMINDERS, adherence_logs=LOGS), dose=False),
    "invalid_reminder_type": _sync(ReminderSyncBatchInput(reminders=[ReminderItemDTO(id="x", title="t", reminder_type="nope")])),
    "invalid_log_action": _sync(ReminderSyncBatchInput(adherence_logs=[AdherenceLogItemDTO(
        id="l", reminder_id="m1", scheduled_time="t", recorded_at="r", action="eaten")])),
}
