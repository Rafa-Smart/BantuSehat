from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest import IsolatedAsyncioTestCase
from unittest.mock import AsyncMock
from uuid import uuid4

from app.application.services.community.members_search_mixin import normalize_query
from app.application.services.community_service import CommunityError, CommunityService


def _db(members: dict[str, dict], **extra):
    async def get(table, params):
        if table == "community_members" and "user_id" in params:
            uid = params["user_id"].removeprefix("eq.")
            return [members[uid]] if uid in members else []
        return extra.get(table, [])

    return SimpleNamespace(
        is_configured=True, get=AsyncMock(side_effect=get), post=AsyncMock(return_value=[{"id": "s"}]),
        patch=AsyncMock(), rpc=AsyncMock(return_value=0),
    )


def _start(days=2, hour=9):
    base = datetime.now(timezone.utc) + timedelta(days=days)
    return base.replace(hour=hour, minute=0, second=0, microsecond=0)


class NormalizeQueryTests(IsolatedAsyncioTestCase):
    async def test_strips_at_and_filter_metacharacters(self):
        self.assertEqual(normalize_query(" @Dr.Budi),(x "), "dr budi x")


class SearchMembersTests(IsolatedAsyncioTestCase):
    async def test_patient_search_only_queries_approved_doctors(self):
        pid = str(uuid4())
        db = _db({pid: {"user_id": pid, "role": "patient"}})
        await CommunityService(db).search_members(pid, "budi")
        table, params = db.get.await_args_list[-1].args
        self.assertEqual(params["role"], "eq.doctor")
        self.assertEqual(params["doctor_status"], "eq.approved")

    async def test_patient_never_triggers_exact_patient_lookup(self):
        pid = str(uuid4())
        db = _db({pid: {"user_id": pid, "role": "patient"}})
        await CommunityService(db).search_members(pid, "siti_p")
        self.assertFalse(any("username" in c.args[1] and str(c.args[1]["username"]).startswith("eq.")
                             for c in db.get.await_args_list))

    async def test_doctor_finds_patient_only_by_exact_username(self):
        did, pid = str(uuid4()), str(uuid4())
        patient = {"user_id": pid, "username": "siti_p", "display_name": "Siti", "role": "patient"}
        db = _db({did: {"user_id": did, "role": "doctor"}})

        async def get(table, params):
            if table == "community_members" and "user_id" in params:
                return [{"user_id": did, "role": "doctor"}]
            if table == "community_members" and params.get("username") == "eq.siti_p":
                return [patient]
            return []

        db.get.side_effect = get
        found = await CommunityService(db).search_members(did, "siti_p")
        self.assertEqual([m["user_id"] for m in found], [pid])

    async def test_short_query_rejected(self):
        pid = str(uuid4())
        with self.assertRaises(CommunityError):
            await CommunityService(_db({pid: {"user_id": pid, "role": "patient"}})).search_members(pid, "a")

    async def test_blocked_members_are_hidden(self):
        pid, did = str(uuid4()), str(uuid4())
        doctor = {"user_id": did, "username": "dr_x", "display_name": "Dr X", "role": "doctor"}

        async def get(table, params):
            if table == "community_members" and "user_id" in params:
                return [{"user_id": pid, "role": "patient"}]
            if table == "community_members":
                return [doctor]
            if table == "community_dm_blocks":
                return [{"blocker_id": did, "blocked_id": pid}]
            return []

        db = _db({})
        db.get.side_effect = get
        self.assertEqual(await CommunityService(db).search_members(pid, "dr x"), [])


class ChangeUsernameTests(IsolatedAsyncioTestCase):
    async def test_rejects_invalid_format(self):
        uid = str(uuid4())
        service = CommunityService(_db({uid: {"user_id": uid, "role": "patient", "username": "abc_123"}}))
        with self.assertRaises(CommunityError):
            await service.change_username(uid, "Bad Name!")

    async def test_cooldown_blocks_second_change(self):
        uid = str(uuid4())
        recent = (datetime.now(timezone.utc) - timedelta(days=2)).isoformat()
        member = {"user_id": uid, "role": "patient", "username": "abc_123", "username_changed_at": recent}
        with self.assertRaises(CommunityError) as caught:
            await CommunityService(_db({uid: member})).change_username(uid, "new_name")
        self.assertEqual(caught.exception.status_code, 429)

    async def test_changes_and_lowercases(self):
        uid = str(uuid4())
        db = _db({uid: {"user_id": uid, "role": "patient", "username": "abc_123"}})
        db.patch.return_value = [{"user_id": uid, "username": "new_name"}]
        await CommunityService(db).change_username(uid, "@New_Name")
        self.assertEqual(db.patch.await_args.args[2]["username"], "new_name")


class SlotCreationTests(IsolatedAsyncioTestCase):
    def _doctor(self):
        did = str(uuid4())
        return did, _db({did: {"user_id": did, "role": "doctor"}})

    async def test_in_person_requires_location(self):
        did, db = self._doctor()
        with self.assertRaises(CommunityError):
            await CommunityService(db).create_slots(
                did, [_start()], duration_minutes=30, kind="in_person", location=" ")
        db.post.assert_not_awaited()

    async def test_rejects_unsupported_duration(self):
        did, db = self._doctor()
        with self.assertRaises(CommunityError):
            await CommunityService(db).create_slots(
                did, [_start()], duration_minutes=25, kind="video", location="")

    async def test_overlapping_batch_rejected_before_insert(self):
        did, db = self._doctor()
        with self.assertRaises(CommunityError) as caught:
            await CommunityService(db).create_slots(
                did, [_start(hour=9), _start(hour=9) + timedelta(minutes=20)],
                duration_minutes=45, kind="video", location="")
        self.assertEqual(caught.exception.status_code, 409)
        db.post.assert_not_awaited()

    async def test_bulk_insert_sends_kind_duration_and_location(self):
        did, db = self._doctor()
        await CommunityService(db).create_slots(
            did, [_start(hour=9), _start(hour=10)], duration_minutes=30,
            kind="in_person", location=" Klinik Sehat ")
        rows = db.post.await_args.args[1]
        self.assertEqual(len(rows), 2)
        self.assertEqual(rows[0]["kind"], "in_person")
        self.assertEqual(rows[0]["location"], "Klinik Sehat")
        start = datetime.fromisoformat(rows[0]["starts_at"])
        self.assertEqual(datetime.fromisoformat(rows[0]["ends_at"]) - start, timedelta(minutes=30))

    async def test_my_slots_marks_booked_slots(self):
        did, db = self._doctor()
        db.get.side_effect = AsyncMock(side_effect=lambda t, p: (
            [{"user_id": did, "role": "doctor"}] if t == "community_members" else
            [{"id": "s1", "starts_at": "x"}, {"id": "s2", "starts_at": "y"}] if t == "doctor_slots" else
            [{"id": "a1", "slot_id": "s2", "status": "confirmed"}]))
        slots = await CommunityService(db).my_slots(did)
        self.assertIsNone(slots[0]["booking_status"])
        self.assertEqual(slots[1]["booking_status"], "confirmed")


class SlotUpdateTests(IsolatedAsyncioTestCase):
    def _setup(self, *, owned=True, booked=False):
        did, sid = str(uuid4()), uuid4()
        db = _db({did: {"user_id": did, "role": "doctor"}},
                 doctor_slots=[{"id": str(sid)}] if owned else [],
                 consultation_appointments=[{"id": "a1"}] if booked else [])
        db.patch.return_value = [{"id": str(sid), "kind": "video"}]
        return did, sid, db

    async def test_updates_open_unbooked_slot(self):
        did, sid, db = self._setup()
        row = await CommunityService(db).update_slot(
            did, sid, _start(hour=10), duration_minutes=30, kind="in_person", location=" Klinik Sehat ")
        self.assertEqual(row["id"], str(sid))
        params, data = db.patch.await_args.args[1:]
        self.assertEqual(params["is_open"], "eq.true")
        self.assertEqual(data["kind"], "in_person")
        self.assertEqual(data["location"], "Klinik Sehat")
        self.assertEqual(datetime.fromisoformat(data["ends_at"]) - datetime.fromisoformat(data["starts_at"]),
                         timedelta(minutes=30))

    async def test_rejects_booked_slot(self):
        did, sid, db = self._setup(booked=True)
        with self.assertRaises(CommunityError) as caught:
            await CommunityService(db).update_slot(
                did, sid, _start(), duration_minutes=20, kind="video", location="")
        self.assertEqual(caught.exception.status_code, 409)
        db.patch.assert_not_awaited()

    async def test_missing_or_closed_slot_is_404(self):
        did, sid, db = self._setup(owned=False)
        with self.assertRaises(CommunityError) as caught:
            await CommunityService(db).update_slot(
                did, sid, _start(), duration_minutes=20, kind="video", location="")
        self.assertEqual(caught.exception.status_code, 404)

    async def test_in_person_requires_location_and_window_is_enforced(self):
        did, sid, db = self._setup()
        with self.assertRaises(CommunityError):
            await CommunityService(db).update_slot(
                did, sid, _start(), duration_minutes=20, kind="in_person", location=" ")
        with self.assertRaises(CommunityError):
            await CommunityService(db).update_slot(
                did, sid, _start(days=90), duration_minutes=20, kind="video", location="")
        db.patch.assert_not_awaited()
