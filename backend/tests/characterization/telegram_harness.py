"""Scenario harness for ManageTelegramNotificationsUseCase and DispatchConsultationNotificationsUseCase (Task 11).

Every collaborator is a recording fake: each call is logged in order with full arguments, so the
goldens pin the order of side effects (profile reads, claims, sends, dispatch records) as well as
the exact HTML of every message. Reminder dispatch runs with explicit `now_utc` values around the
due boundary and across midnight in Asia/Jakarta (UTC+7).
"""

import copy
import hashlib
import hmac
from datetime import date, datetime, timedelta, timezone

from app.application.use_cases.dispatch_consultation_notifications import DispatchConsultationNotificationsUseCase
from app.application.use_cases.manage_telegram_notifications import ManageTelegramNotificationsUseCase
from app.domain.services.telegram_auth_verifier import build_telegram_data_check_string
from task11_support import Recorder, run

TOKEN = "123456789:CHARACTERIZATION_TOKEN"
WEB = "https://bantu.example/a&b/"
NOW_TS = 1_800_000_000
RID = "11111111-2222-3333-4444-555555555555"
RID2 = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"


def utc(y, mo, d, h, mi, s=0):
    return datetime(y, mo, d, h, mi, s, tzinfo=timezone.utc)


class FakeTelegramRepo:
    def __init__(self, rec, profiles=None, enabled=None, reminders=None, by_chat=None,
                 claimed=None, recorded=None):
        self.rec = rec
        self.profiles = copy.deepcopy(profiles or {})
        self.enabled = copy.deepcopy(enabled or [])
        self.reminders = copy.deepcopy(reminders or {})
        self.by_chat = copy.deepcopy(by_chat or {})
        self.claimed = set(claimed or ())
        self.recorded = set(recorded or ())

    async def get_profile(self, user_id):
        self.rec.log("repo", "get_profile", user_id)
        return copy.deepcopy(self.profiles.get(user_id))

    async def update_profile(self, user_id, fields):
        self.rec.log("repo", "update_profile", user_id, fields)
        current = dict(self.profiles.get(user_id) or {"id": user_id, "timezone": "Asia/Jakarta"})
        current.update(fields)
        self.profiles[user_id] = current
        return copy.deepcopy(current)

    async def list_telegram_enabled_profiles(self):
        self.rec.log("repo", "list_telegram_enabled_profiles")
        return copy.deepcopy(self.enabled)

    async def list_active_reminders_for_patient(self, patient_id):
        self.rec.log("repo", "list_active_reminders_for_patient", patient_id)
        return copy.deepcopy(self.reminders.get(patient_id, []))

    async def claim_dispatch(self, **kwargs):
        self.rec.log("repo", "claim_dispatch", **kwargs)
        key = (kwargs["reminder_id"], kwargs["scheduled_date"], kwargs["scheduled_time"], kwargs["phase"])
        if key in self.claimed:
            return False
        self.claimed.add(key)
        return True

    async def has_dispatch_record(self, *args, **kwargs):
        self.rec.log("repo", "has_dispatch_record", *args, **kwargs)
        return tuple(args) in self.recorded

    async def record_dispatch(self, **kwargs):
        self.rec.log("repo", "record_dispatch", **kwargs)
        self.recorded.add((kwargs["reminder_id"], kwargs["scheduled_date"], kwargs["scheduled_time"]))

    async def get_profile_by_chat(self, chat_id):
        self.rec.log("repo", "get_profile_by_chat", chat_id)
        return copy.deepcopy(self.by_chat.get(chat_id))


class FakeBot:
    def __init__(self, rec, configured=True, identity=None, sends=None):
        self.rec = rec
        self._configured = configured
        self.identity = {"ok": True, "username": "BantuSehatBot"} if identity is None else identity
        self.sends = list(sends or [])
        self.message_id = 500

    @property
    def is_configured(self):
        return self._configured

    async def get_identity(self):
        self.rec.log("bot", "get_identity")
        if isinstance(self.identity, Exception):
            raise self.identity
        return copy.deepcopy(self.identity)

    async def send_message(self, *args, **kwargs):
        self.rec.log("bot", "send_message", *args, **kwargs)
        if self.sends:
            outcome = self.sends.pop(0)
            if isinstance(outcome, Exception):
                raise outcome
            return copy.deepcopy(outcome)
        self.message_id += 1
        return {"ok": True, "message_id": self.message_id}

    async def send_location(self, *args, **kwargs):
        self.rec.log("bot", "send_location", *args, **kwargs)
        if self.sends:
            outcome = self.sends.pop(0)
            if isinstance(outcome, Exception):
                raise outcome
            return copy.deepcopy(outcome)
        return {"ok": True}

    async def answer_callback(self, callback_id, text):
        self.rec.log("bot", "answer_callback", callback_id, text)
        return True


class FakeDoseRepo:
    def __init__(self, rec, states=None, fail_set=False):
        self.rec = rec
        self.states = dict(states or {})
        self.fail_set = fail_set

    async def get_state(self, patient_id, reminder_id, scheduled_date, scheduled_time):
        self.rec.log("dose", "get_state", patient_id, reminder_id, scheduled_date, scheduled_time)
        return copy.deepcopy(self.states.get((reminder_id, scheduled_date.isoformat(), scheduled_time)))

    async def set_state(self, **kwargs):
        self.rec.log("dose", "set_state", **kwargs)
        if self.fail_set:
            raise RuntimeError("db down")
        return {"status": kwargs["status"], "source": kwargs["source"]}

    async def list_states(self, patient_id, since=None):
        self.rec.log("dose", "list_states", patient_id, since)
        return [{"reminder_id": RID, "status": "taken"}]


def make(rec, *, repo=None, bot=None, dose=None, token=TOKEN, username="BantuSehatBot", url=WEB):
    return ManageTelegramNotificationsUseCase(
        repo or FakeTelegramRepo(rec), bot or FakeBot(rec), token, username, dose, public_web_url=url)


def signed(payload, token=TOKEN):
    out = dict(payload)
    secret = hashlib.sha256(token.encode("utf-8")).digest()
    out["hash"] = hmac.new(secret, build_telegram_data_check_string(out).encode("utf-8"), hashlib.sha256).hexdigest()
    return out


LINKED = {"id": "u1", "telegram_chat_id": 777, "telegram_notifications_enabled": True,
          "timezone": "Asia/Jakarta", "phone_number": "+6281234567890",
          "telegram_username": "pasien", "telegram_first_name": "Budi", "telegram_linked_at": "2026-01-01T00:00:00+00:00"}

# --------------------------------------------------------------------------- status / profile


def _status(profile, identity, configured=True, username="BantuSehatBot"):
    def scenario():
        rec = Recorder()
        repo = FakeTelegramRepo(rec, profiles={"u1": profile} if profile is not None else {})
        uc = make(rec, repo=repo, bot=FakeBot(rec, configured=configured, identity=identity), username=username)
        return run(lambda: uc.get_status("u1"), rec)
    return scenario


STATUS_CASES = {
    "no_profile_identity_ok": _status(None, {"ok": True, "username": "BantuSehatBot"}),
    "linked_identity_match_casefold": _status(LINKED, {"ok": True, "username": "@bantusehatbot"}),
    "linked_identity_mismatch": _status(LINKED, {"ok": True, "username": "OtherBot"}),
    "identity_ok_empty_username": _status(LINKED, {"ok": True, "username": ""}),
    "identity_invalid_token": _status(LINKED, {"ok": False, "error_code": "invalid_token"}),
    "identity_not_configured": _status(LINKED, {"ok": False, "error_code": "not_configured"}),
    "identity_network_error": _status(LINKED, {"ok": False, "error_code": "network"}),
    "identity_empty_dict": _status(LINKED, {}),
    "bot_not_configured": _status(LINKED, None, configured=False),
    "custom_username_at_prefix": _status({"id": "u1", "telegram_chat_id": 0, "telegram_notifications_enabled": True,
                                           "phone_number": "", "timezone": None},
                                          {"ok": True, "username": "MyBot"}, username="@MyBot"),
    "linked_but_disabled": _status(dict(LINKED, telegram_notifications_enabled=False), {"ok": True, "username": "BantuSehatBot"}),
}


def _profile_ops(name):
    def scenario():
        rec = Recorder()
        profiles = {"u1": LINKED, "u2": {"id": "u2", "timezone": "Asia/Jakarta"}}
        uc = make(rec, repo=FakeTelegramRepo(rec, profiles=profiles))
        ops = {
            "update_phone": lambda: uc.update_phone("u1", "0812-3456-7890", "Asia/Makassar"),
            "update_phone_default_tz": lambda: uc.update_phone("u2", "+62 812 3456 7890"),
            "update_phone_invalid": lambda: uc.update_phone("u1", "12"),
            "enable_unlinked": lambda: uc.set_notifications_enabled("u2", True),
            "enable_missing_profile": lambda: uc.set_notifications_enabled("nobody", True),
            "enable_linked": lambda: uc.set_notifications_enabled("u1", True),
            "disable_unlinked": lambda: uc.set_notifications_enabled("u2", False),
            "unlink": lambda: uc.unlink_telegram("u1"),
        }
        return run(ops[name], rec)
    return scenario


PROFILE_CASES = {name: _profile_ops(name) for name in (
    "update_phone", "update_phone_default_tz", "update_phone_invalid", "enable_unlinked",
    "enable_missing_profile", "enable_linked", "disable_unlinked", "unlink")}

# --------------------------------------------------------------------------- link_telegram

WIDGET = {"id": 424242, "first_name": 'Budi <b>&"Ani"', "username": "budi_tg", "auth_date": NOW_TS - 30}


def _link(payload, *, token=TOKEN, identity=None, sends=None, now_ts=NOW_TS, username="BantuSehatBot", sign=True):
    def scenario():
        rec = Recorder()
        repo = FakeTelegramRepo(rec, profiles={"u1": {"id": "u1", "timezone": "Asia/Jayapura", "phone_number": "+62811"}})
        bot = FakeBot(rec, identity=identity, sends=sends)
        uc = make(rec, repo=repo, bot=bot, token=token, username=username)
        body = signed(payload) if sign else dict(payload)
        return run(lambda: uc.link_telegram("u1", body, now_ts=now_ts), rec)
    return scenario


LINK_CASES = {
    "no_token": _link(WIDGET, token="  "),
    "identity_invalid_token": _link(WIDGET, identity={"ok": False, "error_code": "invalid_token"}),
    "identity_mismatch": _link(WIDGET, identity={"ok": True, "username": "Other"}),
    "identity_ok_no_username": _link(WIDGET, identity={"ok": True}),
    "expired": _link(dict(WIDGET, auth_date=NOW_TS - 5000)),
    "bad_signature": _link(WIDGET, sign=False),
    "missing_hash_is_signature_error": _link({"id": 1, "auth_date": NOW_TS}, sign=False),
    "success_escaped_first_name": _link(WIDGET),
    "success_username_only": _link({"id": 5, "username": "u<&>", "auth_date": NOW_TS - 1}),
    "success_no_names": _link({"id": "6", "auth_date": NOW_TS - 1}),
    "identity_network_error_continues": _link(WIDGET, identity={"ok": False, "error_code": "network"}),
    "welcome_failed_with_error": _link(WIDGET, sends=[{"ok": False, "error": "chat not found"}]),
    "welcome_failed_without_error": _link(WIDGET, sends=[{"ok": False}]),
    "custom_bot_username_escaped": _link(WIDGET, username="@Bot&<Co>", identity={"ok": True, "username": "bot&<co>"}),
}

# --------------------------------------------------------------------------- test / community / engagement


def _send(name):
    def scenario():
        rec = Recorder()
        profiles = {
            "linked": LINKED,
            "linked_tz": dict(LINKED, timezone="Asia/Makassar"),
            "linked_no_tz": dict(LINKED, timezone=None),
            "linked_bad_tz": dict(LINKED, timezone="Mars/Base"),
            "disabled": dict(LINKED, telegram_notifications_enabled=False),
            "unlinked": {"id": "unlinked", "telegram_chat_id": None, "telegram_notifications_enabled": True},
        }
        sends = None
        if name.endswith("_fail"):
            sends = [{"ok": False, "error": "Forbidden: bot was blocked"}]
        elif name.endswith("_fail_noerr"):
            sends = [{"ok": False}]
        uc = make(rec, repo=FakeTelegramRepo(rec, profiles=profiles), bot=FakeBot(rec, sends=sends))
        ops = {
            "test_ok": lambda: uc.send_test_notification("linked"),
            "test_tz": lambda: uc.send_test_notification("linked_tz", "medication"),
            "test_no_tz": lambda: uc.send_test_notification("linked_no_tz"),
            "test_bad_tz": lambda: uc.send_test_notification("linked_bad_tz"),
            "test_unlinked": lambda: uc.send_test_notification("unlinked"),
            "test_missing": lambda: uc.send_test_notification("nobody"),
            "test_fail": lambda: uc.send_test_notification("linked"),
            "test_fail_noerr": lambda: uc.send_test_notification("linked"),
            "community_ok": lambda: uc.send_community_notification("linked", 'Tips <diet> & "gula"', "Dr. A&B <x>"),
            "community_default_author": lambda: uc.send_community_notification("linked", "Judul"),
            "community_disabled": lambda: uc.send_community_notification("disabled", "x"),
            "community_unlinked": lambda: uc.send_community_notification("unlinked", "x"),
            "community_missing": lambda: uc.send_community_notification("nobody", "x"),
            "community_fail": lambda: uc.send_community_notification("linked", "x"),
            "engagement_ok": lambda: uc.send_system_engagement_notification("linked", "Hai <you> & 'me'", 'Pesan "penting" <b>'),
            "engagement_disabled": lambda: uc.send_system_engagement_notification("disabled", "h", "m"),
            "engagement_missing": lambda: uc.send_system_engagement_notification("nobody", "h", "m"),
            "engagement_unlinked": lambda: uc.send_system_engagement_notification("unlinked", "h", "m"),
        }
        return run(ops[name], rec)
    return scenario


SEND_CASES = {name: _send(name) for name in (
    "test_ok", "test_tz", "test_no_tz", "test_bad_tz", "test_unlinked", "test_missing", "test_fail", "test_fail_noerr",
    "community_ok", "community_default_author", "community_disabled", "community_unlinked", "community_missing",
    "community_fail", "engagement_ok", "engagement_disabled", "engagement_missing", "engagement_unlinked")}

# --------------------------------------------------------------------------- reminder schedule helpers

MED = {"id": RID, "reminder_type": "medication", "title": 'Amoxicillin <500mg> & "vit"',
       "dosage_instructions": "1 tablet <sesudah> makan & minum", "scheduled_times": ["00:00", "08:00", "23:58"],
       "start_date": "2026-12-01", "end_date": None}
WOUND = {"id": RID2, "reminder_type": "wound_care", "title": None, "dosage_instructions": None,
         "scheduled_times": ["00:01", "07:30"], "start_date": "2026-12-01T00:00:00", "end_date": "2026-12-31"}
OTHER = {"id": "r-other", "reminder_type": "exercise", "title": "Jalan", "dosage_instructions": "",
         "scheduled_times": ["00:02"], "start_date": "", "end_date": ""}

DUE_AT_CASES = {
    "inside_window": (dict(MED, scheduled_times=["08:00", "07:56", "07:55", "08:01", "8:0", "x", "08:00:00", 9, "ab:cd"]),
                      datetime(2026, 12, 11, 8, 0), 5),
    "before_start": (dict(MED, start_date="2026-12-12"), datetime(2026, 12, 11, 8, 0), 5),
    "after_end": (dict(MED, end_date="2026-12-10T23:59:59"), datetime(2026, 12, 11, 8, 0), 5),
    "not_a_list": (dict(MED, scheduled_times="08:00"), datetime(2026, 12, 11, 8, 0), 5),
    "missing_times": ({"start_date": None}, datetime(2026, 12, 11, 8, 0), 5),
    "zero_window": (dict(MED, scheduled_times=["08:00", "07:59"]), datetime(2026, 12, 11, 8, 0), 0),
    "midnight_no_wrap": (dict(MED, scheduled_times=["23:58", "00:00"]), datetime(2026, 12, 12, 0, 1), 5),
}


def run_due_at(name):
    reminder, local_dt, window = DUE_AT_CASES[name]
    return ManageTelegramNotificationsUseCase._is_reminder_due_at(copy.deepcopy(reminder), local_dt, window)


def _wib(y, mo, d, h, mi, s=0):
    from zoneinfo import ZoneInfo
    return datetime(y, mo, d, h, mi, s, tzinfo=ZoneInfo("Asia/Jakarta"))


DUE_PHASE_CASES = {
    "med_due_exact": (MED, _wib(2026, 12, 11, 8, 0), 5),
    "med_due_last_minute": (MED, _wib(2026, 12, 11, 8, 4, 59), 5),
    "med_due_window_end": (MED, _wib(2026, 12, 11, 8, 5), 5),
    "med_before_due": (MED, _wib(2026, 12, 11, 7, 59, 59), 5),
    "med_pre": (MED, _wib(2026, 12, 11, 7, 0), 5),
    "med_plus30": (MED, _wib(2026, 12, 11, 8, 30), 5),
    "med_plus60_plus90": (dict(MED, scheduled_times=["08:00", "08:30"]), _wib(2026, 12, 11, 9, 0), 5),
    "med_plus90": (MED, _wib(2026, 12, 11, 9, 34), 5),
    "midnight_prev_day_slot": (MED, _wib(2026, 12, 12, 0, 1), 5),
    "midnight_pre_of_next_day": (MED, _wib(2026, 12, 11, 23, 0), 5),
    "midnight_slot_before": (MED, _wib(2026, 12, 11, 23, 59, 59), 5),
    "midnight_slot_after": (MED, _wib(2026, 12, 12, 0, 0, 0), 5),
    "midnight_plus30_across": (dict(MED, scheduled_times=["23:45"]), _wib(2026, 12, 12, 0, 15), 5),
    "start_date_filters_yesterday": (dict(MED, start_date="2026-12-12"), _wib(2026, 12, 12, 0, 1), 5),
    "end_date_filters_today": (dict(MED, end_date="2026-12-11"), _wib(2026, 12, 12, 0, 0), 5),
    "wound_only_due": (WOUND, _wib(2026, 12, 11, 7, 30), 5),
    "wound_pre_time_nothing": (WOUND, _wib(2026, 12, 11, 6, 30), 5),
    "invalid_slots": (dict(MED, scheduled_times=["24:00", "12:60", "x", None, "1:2:3", "07:00"]), _wib(2026, 12, 11, 7, 0), 5),
    "not_list": (dict(MED, scheduled_times={"a": 1}), _wib(2026, 12, 11, 7, 0), 5),
    "zero_window": (MED, _wib(2026, 12, 11, 8, 0, 30), 0),
    "wide_window": (MED, _wib(2026, 12, 11, 8, 40), 45),
}


def run_due_phases(name):
    reminder, now, window = DUE_PHASE_CASES[name]
    return [[d.isoformat(), slot, phase] for d, slot, phase in
            ManageTelegramNotificationsUseCase._due_phases(copy.deepcopy(reminder), now, window)]

# --------------------------------------------------------------------------- dispatch_due_reminders

P1 = {"id": "p1", "telegram_chat_id": "9001", "timezone": None}
P2 = {"id": "p2", "telegram_chat_id": 9002, "timezone": "Mars/Olympus"}
P3 = {"id": "p3", "telegram_chat_id": 9003, "timezone": "Asia/Jayapura"}


def _dispatch(now_utc, *, enabled=(P1,), reminders=None, dose=True, states=None, sends=None, claimed=(),
              recorded=(), window=5, runs=1, pass_now=True):
    def scenario():
        rec = Recorder()
        repo = FakeTelegramRepo(rec, enabled=list(enabled), reminders=reminders if reminders is not None else {"p1": [MED, WOUND, OTHER]},
                                claimed=claimed, recorded=recorded)
        dose_repo = FakeDoseRepo(rec, states=states) if dose else None
        uc = make(rec, repo=repo, bot=FakeBot(rec, sends=sends), dose=dose_repo)

        async def go():
            out = []
            for _ in range(runs):
                if pass_now:
                    out.append(await uc.dispatch_due_reminders(now_utc=now_utc, window_minutes=window))
                else:
                    out.append(await uc.dispatch_due_reminders())
            return out
        return run(go, rec)
    return scenario


DISPATCH_CASES = {
    "empty_profiles": _dispatch(utc(2026, 12, 11, 1, 0), enabled=[]),
    "profile_without_id_or_chat": _dispatch(utc(2026, 12, 11, 1, 0), enabled=[{"telegram_chat_id": 1}, {"id": "px", "telegram_chat_id": None}]),
    "no_reminders": _dispatch(utc(2026, 12, 11, 1, 0), reminders={}),
    # 08:00 WIB == 01:00 UTC
    "med_due_exact_with_dose": _dispatch(utc(2026, 12, 11, 1, 0)),
    "med_due_window_last_second": _dispatch(utc(2026, 12, 11, 1, 4, 59)),
    "med_due_window_closed": _dispatch(utc(2026, 12, 11, 1, 5)),
    "med_just_before_due": _dispatch(utc(2026, 12, 11, 0, 59, 59)),
    "med_pre_phase_no_markup": _dispatch(utc(2026, 12, 11, 0, 0)),
    "med_plus30_status_line": _dispatch(utc(2026, 12, 11, 1, 30)),
    "med_plus90": _dispatch(utc(2026, 12, 11, 2, 30)),
    "med_taken_is_skipped": _dispatch(utc(2026, 12, 11, 1, 30), states={(RID, "2026-12-11", "08:00"): {"status": "taken"}}),
    "med_state_snoozed_still_sent": _dispatch(utc(2026, 12, 11, 1, 30), states={(RID, "2026-12-11", "08:00"): {"status": "snoozed"}}),
    "already_claimed_is_skipped": _dispatch(utc(2026, 12, 11, 1, 0), claimed=[(RID, "2026-12-11", "08:00", "due")]),
    "idempotent_second_run": _dispatch(utc(2026, 12, 11, 1, 0), runs=2),
    # midnight in Asia/Jakarta: 23:58 WIB slot (16:58 UTC) and 00:00/00:01/00:02 slots of the next day
    "midnight_before_slot_2358": _dispatch(utc(2026, 12, 11, 16, 57, 59)),
    "midnight_at_slot_2358": _dispatch(utc(2026, 12, 11, 16, 58)),
    "midnight_just_before_0000": _dispatch(utc(2026, 12, 11, 16, 59, 59)),
    "midnight_at_0000_next_day": _dispatch(utc(2026, 12, 11, 17, 0)),
    "midnight_after_0001_all_types": _dispatch(utc(2026, 12, 11, 17, 2)),
    "midnight_plus30_previous_day_slot": _dispatch(utc(2026, 12, 11, 17, 28)),
    "midnight_pre_for_tomorrow": _dispatch(utc(2026, 12, 11, 16, 0)),
    "wound_without_dose_repo_new": _dispatch(utc(2026, 12, 11, 0, 30), dose=False),
    "wound_without_dose_repo_recorded": _dispatch(utc(2026, 12, 11, 0, 30), dose=False, recorded=[(RID2, "2026-12-11", "07:30")]),
    "med_without_dose_repo_no_markup": _dispatch(utc(2026, 12, 11, 1, 0), dose=False),
    "med_without_dose_repo_pre_skipped_by_record": _dispatch(utc(2026, 12, 11, 1, 2), dose=False, runs=2),
    "send_failure_with_error": _dispatch(utc(2026, 12, 11, 1, 0), sends=[{"ok": False, "error": "blocked"}]),
    "send_failure_without_error": _dispatch(utc(2026, 12, 11, 1, 0), sends=[{"ok": False}]),
    "send_ok_without_message_id": _dispatch(utc(2026, 12, 11, 1, 0), sends=[{"ok": True}]),
    "invalid_timezone_falls_back_to_jakarta": _dispatch(utc(2026, 12, 11, 1, 0), enabled=[P2], reminders={"p2": [MED]}),
    "jayapura_timezone": _dispatch(utc(2026, 12, 10, 23, 0), enabled=[P3, P1], reminders={"p3": [MED], "p1": [MED]}),
    "zero_window_uses_one_minute": _dispatch(utc(2026, 12, 11, 1, 0, 30), window=0),
    "frozen_now_when_not_passed": _dispatch(None, pass_now=False),
    "dates_outside_range": _dispatch(utc(2026, 12, 11, 1, 0), reminders={"p1": [dict(MED, start_date="2026-12-12"),
                                                                              dict(MED, id="r-end", end_date="2026-12-10")]}),
    "bad_slots_ignored": _dispatch(utc(2026, 12, 11, 1, 0), reminders={"p1": [dict(MED, scheduled_times=["25:00", "8", 7, "08:00"]),
                                                                            dict(WOUND, scheduled_times="08:00")]}),
}

# --------------------------------------------------------------------------- dose callback


def _callback(update, *, dose=True, by_chat=None, fail_set=False):
    def scenario():
        rec = Recorder()
        repo = FakeTelegramRepo(rec, by_chat=by_chat if by_chat is not None else {777: {"id": "p1", "telegram_notifications_enabled": True}})
        uc = make(rec, repo=repo, dose=FakeDoseRepo(rec, fail_set=fail_set) if dose else None)
        return run(lambda: uc.handle_dose_callback(copy.deepcopy(update)), rec)
    return scenario


def _cb(data="dose:%s:20261211:0800" % RID, chat=777, sender=777, cid="cb1"):
    return {"callback_query": {"id": cid, "data": data, "message": {"chat": {"id": chat}}, "from": {"id": sender}}}


CALLBACK_CASES = {
    "empty_update": _callback({}),
    "no_callback_id": _callback(_cb(cid="")),
    "sender_mismatch": _callback(_cb(sender=778)),
    "no_dose_repo": _callback(_cb(), dose=False),
    "bad_data": _callback(_cb(data="dose:short:20261211:0800")),
    "unknown_chat": _callback(_cb(), by_chat={}),
    "notifications_disabled": _callback(_cb(), by_chat={777: {"id": "p1", "telegram_notifications_enabled": False}}),
    "set_state_fails": _callback(_cb(), fail_set=True),
    "invalid_date_fails": _callback(_cb(data="dose:%s:20261399:0800" % RID)),
    "success": _callback(_cb()),
}

# --------------------------------------------------------------------------- consultation dispatch


class FakeConsultDb:
    def __init__(self, rec, tables, claims=None):
        self.rec = rec
        self.tables = copy.deepcopy(tables)
        self.claims = list(claims or [])

    async def get(self, table, params):
        self.rec.log("db", "get", table, params)
        return copy.deepcopy(self.tables.get(table, []))

    async def rpc(self, name, payload):
        self.rec.log("db", "rpc", name, payload)
        return self.claims.pop(0) if self.claims else True

    async def patch(self, table, params, data):
        self.rec.log("db", "patch", table, params, data)
        return [data]


class FakeWebRepo:
    def __init__(self, rec, subs):
        self.rec = rec
        self.subs = copy.deepcopy(subs)

    async def list_subscriptions(self, user_id):
        self.rec.log("web_repo", "list_subscriptions", user_id)
        return copy.deepcopy(self.subs.get(user_id, []))

    async def remove_subscription(self, user_id, endpoint):
        self.rec.log("web_repo", "remove_subscription", user_id, endpoint)


class FakePush:
    def __init__(self, rec, outcomes):
        self.rec = rec
        self.outcomes = list(outcomes or [])

    async def send(self, subscription, payload):
        self.rec.log("push", "send", subscription, payload)
        return self.outcomes.pop(0) if self.outcomes else (True, False)


CNOW = utc(2026, 12, 11, 2, 0)
SLOTS = [
    {"id": "s-day", "starts_at": "2026-12-12T02:00:00Z"},           # exactly 1 day ahead -> day_before
    {"id": "s-hour", "starts_at": "2026-12-11T03:00:00+00:00"},     # exactly 1 hour ahead -> hour_before
    {"id": "s-edge", "starts_at": "2026-12-11T02:55:00+00:00"},     # lead == now - window -> not due
    {"id": "s-inside", "starts_at": "2026-12-12T01:55:01+00:00"},   # just inside the window
]
APPTS = [
    {"id": "a1", "slot_id": "s-day", "patient_id": "pat1", "doctor_id": "doc1", "note": 'Kontrol <gula> & "tensi"'},
    {"id": "a2", "slot_id": "s-hour", "patient_id": "pat2", "doctor_id": "doc2", "note": None},
    {"id": "a3", "slot_id": "s-inside", "patient_id": "pat1", "doctor_id": "doc1", "note": ""},
]
PROFILES = [
    {"id": "pat1", "timezone": "Asia/Makassar", "telegram_chat_id": 11, "telegram_notifications_enabled": True,
     "web_notifications_enabled": True},
    {"id": "doc1", "timezone": "Bad/Zone", "telegram_chat_id": 21, "telegram_notifications_enabled": True,
     "web_notifications_enabled": False},
    {"id": "pat2", "timezone": None, "telegram_chat_id": None, "telegram_notifications_enabled": True,
     "web_notifications_enabled": True},
]
MEMBERS = [{"user_id": "doc1", "display_name": "dr. <Sari> & Co"}, {"user_id": "doc2", "display_name": None}]
SUBS = {"pat1": [{"id": "sub1", "endpoint": "https://push/1"}, {"id": "sub2", "endpoint": "https://push/2"}],
        "pat2": [{"id": "sub3", "endpoint": "https://push/3"}]}


def _consult(*, slots=SLOTS, appts=APPTS, profiles=PROFILES, members=MEMBERS, claims=None, sends=None,
             push=None, now=CNOW, window=5, url=WEB, pass_now=True):
    def scenario():
        rec = Recorder()
        db = FakeConsultDb(rec, {"doctor_slots": slots, "consultation_appointments": appts,
                                 "profiles": profiles, "community_members": members}, claims)
        uc = DispatchConsultationNotificationsUseCase(db, FakeWebRepo(rec, SUBS), FakeBot(rec, sends=sends),
                                                      FakePush(rec, push), public_web_url=url)
        if pass_now:
            return run(lambda: uc.dispatch_due(now, window), rec)
        return run(lambda: uc.dispatch_due(), rec, now=now)
    return scenario


CONSULT_CASES = {
    "no_slots": _consult(slots=[]),
    "slots_not_due": _consult(slots=[SLOTS[2], {"id": "s-far", "starts_at": "2026-12-13T02:00:00+00:00"}]),
    "due_but_no_appointments": _consult(appts=[]),
    "full_fanout": _consult(push=[(True, False), (False, True), (True, True)]),
    "claims_rejected": _consult(claims=[False, True, False, False, True, False]),
    "telegram_send_fails": _consult(sends=[{"ok": False}, {"ok": True}]),
    "missing_profiles_and_members": _consult(profiles=[], members=[]),
    "frozen_now_default": _consult(pass_now=False, now=CNOW),
    "zero_window": _consult(window=0),
    "url_without_trailing_slash": _consult(url="https://x.example", appts=APPTS[1:2]),
}
