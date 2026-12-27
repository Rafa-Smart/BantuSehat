import unittest
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from app.application.services.community.chat_policy import CHAT_WINDOW
from app.application.services.community_dm_service import CommunityDmService
from app.application.services.community_service import CommunityError, CommunityService


class FakeDmStore:
    is_configured = True
    base_url = "https://example.supabase.co"

    def __init__(self):
        self.tables = {name: [] for name in (
            "community_members", "community_posts", "community_follows", "community_likes",
            "community_comments", "community_saves", "community_dm_threads",
            "community_dm_messages", "community_dm_blocks",
            "consultation_appointments", "doctor_slots",
        )}

    async def get(self, table, params=None):
        params = params or {}
        rows = list(self.tables[table])
        for key, condition in params.items():
            if key in ("select", "order", "limit", "offset"):
                continue
            if key == "or":
                clauses = condition.removeprefix("(").removesuffix(")").split(",")
                rows = [row for row in rows if any(str(row.get(col)) == value for col, value in (clause.split(".eq.") for clause in clauses))]
            elif condition == "is.null":
                rows = [row for row in rows if row.get(key) is None]
            elif condition.startswith("eq."):
                rows = [row for row in rows if str(row.get(key)).lower() == condition[3:].lower()]
            elif condition.startswith("neq."):
                rows = [row for row in rows if str(row.get(key)) != condition[4:]]
            elif condition.startswith("in.("):
                allowed = set(condition[4:-1].split(","))
                rows = [row for row in rows if str(row.get(key)) in allowed]
            elif condition.startswith("lt."):
                rows = [row for row in rows if row.get(key) < condition[3:]]
        if params.get("order", "").startswith("created_at.desc"):
            rows.sort(key=lambda row: row["created_at"], reverse=True)
        if params.get("order", "").startswith("last_message_at.desc"):
            rows.sort(key=lambda row: row.get("last_message_at") or "", reverse=True)
        return [dict(row) for row in rows[:params.get("limit", len(rows))]]

    async def upsert(self, table, data):
        if table == "community_members":
            current = await self.get(table, {"user_id": f"eq.{data['user_id']}", "limit": 1})
            if current:
                return current
            row = {"bio": "", "role": "patient", "specialty": "", "doctor_status": "none", **data}
            self.tables[table].append(row)
            return [row]
        if table == "community_dm_blocks":
            current = await self.get(table, {"blocker_id": f"eq.{data['blocker_id']}", "blocked_id": f"eq.{data['blocked_id']}"})
            if current:
                return current
        self.tables[table].append(data)
        return [data]

    async def delete(self, table, params):
        removed = await self.get(table, params)
        self.tables[table] = [row for row in self.tables[table] if row not in removed]
        return removed

    async def rpc(self, name, payload):
        if name == "consume_community_action_limit":
            return 0
        if name == "community_follow_counts":
            return [{"followers_count": 0, "following_count": 0}]
        if name == "community_dm_start":
            actor, other = payload["p_actor"], payload["p_other"]
            pair = sorted([actor, other])
            found = [row for row in self.tables["community_dm_threads"] if [row["member_low"], row["member_high"]] == pair]
            if found:
                row = found[0]
            else:
                row = {"id": str(uuid4()), "member_low": pair[0], "member_high": pair[1],
                       "requested_by": actor, "status": "pending", "last_message_at": None,
                       "last_message_preview": "", "last_message_sender_id": None,
                       "unread_low": 0, "unread_high": 0}
                self.tables["community_dm_threads"].append(row)
            await self.rpc("community_dm_send", {"p_actor": actor, "p_thread": row["id"],
                                                "p_body": payload["p_body"], "p_nonce": payload["p_nonce"]})
            return row["id"]
        if name == "community_dm_send":
            existing = await self.get("community_dm_messages", {
                "thread_id": f"eq.{payload['p_thread']}", "sender_id": f"eq.{payload['p_actor']}",
                "client_nonce": f"eq.{payload['p_nonce']}", "limit": 1,
            })
            if existing:
                return existing[0]
            thread = next(row for row in self.tables["community_dm_threads"] if row["id"] == payload["p_thread"])
            message = {"id": str(uuid4()), "thread_id": thread["id"], "sender_id": payload["p_actor"],
                       "client_nonce": payload["p_nonce"], "body": payload["p_body"],
                       "created_at": "2026-12-01T08:00:00+00:00", "read_at": None}
            self.tables["community_dm_messages"].append(message)
            thread["last_message_at"] = message["created_at"]
            thread["last_message_preview"] = message["body"]
            thread["last_message_sender_id"] = message["sender_id"]
            peer = thread["member_high"] if message["sender_id"] == thread["member_low"] else thread["member_low"]
            thread["unread_low" if peer == thread["member_low"] else "unread_high"] += 1
            return message
        if name == "community_dm_decide":
            thread = next(row for row in self.tables["community_dm_threads"] if row["id"] == payload["p_thread"])
            thread["status"] = "active" if payload["p_accept"] else "declined"
            return thread["status"]
        if name == "community_dm_mark_read":
            thread = next(row for row in self.tables["community_dm_threads"] if row["id"] == payload["p_thread"])
            actor = payload["p_actor"]
            thread["unread_low" if actor == thread["member_low"] else "unread_high"] = 0
            for message in self.tables["community_dm_messages"]:
                if message["thread_id"] == thread["id"] and message["sender_id"] != actor:
                    message["read_at"] = "2026-12-01T08:01:00+00:00"
            return True
        raise AssertionError(name)


class CommunityDmTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.db = FakeDmStore()
        self.alice, self.bob, self.stranger = (str(uuid4()) for _ in range(3))
        for user_id, name in ((self.alice, "Alice"), (self.bob, "Bob"), (self.stranger, "Stranger")):
            await self.db.upsert("community_members", {"user_id": user_id, "display_name": name})
        self.service = CommunityDmService(self.db)

    async def test_profile_shows_only_public_posts_and_fields(self):
        self.db.tables["community_members"][0]["license_reference"] = "SECRET-LICENSE"
        self.db.tables["community_posts"] = [
            {"id": str(uuid4()), "author_id": self.alice, "caption": "Public", "anonymous": False,
             "hidden_at": None, "image_path": None, "created_at": "2026-12-01T08:00:00+00:00"},
            {"id": str(uuid4()), "author_id": self.alice, "caption": "Private identity", "anonymous": True,
             "hidden_at": None, "image_path": None, "created_at": "2026-12-01T08:01:00+00:00"},
        ]
        service = CommunityService(self.db)
        profile = await service.public_profile(UUID(self.alice), self.bob)
        posts = await service.public_member_posts(UUID(self.alice), self.bob)
        self.assertNotIn("license_reference", profile)
        self.assertEqual([post["caption"] for post in posts], ["Public"])

    async def test_request_accept_read_and_isolate_participants(self):
        first = await self.service.start(self.alice, UUID(self.bob), "Halo", uuid4())
        self.assertEqual(first["status"], "pending")
        self.assertEqual((await self.service.find_with(self.alice, UUID(self.bob)))["id"], first["id"])
        self.assertEqual((await self.service.list_threads(self.bob))[0]["unread_count"], 1)
        with self.assertRaises(CommunityError):
            await self.service.list_messages(self.stranger, UUID(first["id"]))
        with self.assertRaises(CommunityError):
            await self.service.send(self.bob, UUID(first["id"]), "Belum diterima", uuid4())
        await self.service.decide(self.bob, UUID(first["id"]), True)
        sent = await self.service.send(self.bob, UUID(first["id"]), "Hai", uuid4())
        self.assertEqual(len(await self.service.list_messages(self.alice, UUID(first["id"]))), 2)
        await self.service.mark_read(self.alice, UUID(first["id"]))
        self.assertEqual((await self.service.get_thread(self.alice, UUID(first["id"])))["unread_count"], 0)
        self.assertIsNotNone(next(message for message in await self.service.list_messages(self.bob, UUID(first["id"])) if message["id"] == sent["id"])["read_at"])
        self.assertEqual(sent["body"], "Hai")

    async def test_wait_returns_new_message_immediately_and_empty_on_timeout(self):
        thread = await self.service.start(self.alice, UUID(self.bob), "Halo", uuid4())
        tid = UUID(thread["id"])
        known = await self.service.list_messages(self.bob, tid)
        after = known[-1]["created_at"]
        idle = await self.service.wait_for_update(self.bob, tid, after, 0, wait_seconds=0)
        self.assertFalse(idle["changed"])
        self.assertEqual(idle["messages"], [])
        await self.service.decide(self.bob, tid, True)
        await self.service.send(self.alice, tid, "Ada kabar?", uuid4())
        # Fake store memberi semua pesan cap waktu sama; pakai kursor lebih lama.
        fresh = await self.service.wait_for_update(self.bob, tid, "2026-11-30T00:00:00+00:00", 0, wait_seconds=0)
        self.assertTrue(fresh["changed"])
        self.assertIn("Ada kabar?", [m["body"] for m in fresh["messages"]])
        with self.assertRaises(CommunityError):
            await self.service.wait_for_update(self.stranger, tid, after, 0, wait_seconds=0)

    async def test_block_prevents_new_messages(self):
        thread = await self.service.start(self.alice, UUID(self.bob), "Halo", uuid4())
        await self.service.decide(self.bob, UUID(thread["id"]), True)
        await self.service.set_block(self.bob, UUID(self.alice), True)
        with self.assertRaises(CommunityError):
            await self.service.send(self.alice, UUID(thread["id"]), "Tidak boleh", uuid4())
        await self.service.set_block(self.bob, UUID(self.alice), False)
        self.assertFalse((await self.service.get_thread(self.bob, UUID(thread["id"])))["blocked_by_me"])

    async def test_retrying_first_message_keeps_one_thread_and_message(self):
        nonce = uuid4()
        first = await self.service.start(self.alice, UUID(self.bob), "Halo", nonce)
        again = await self.service.start(self.alice, UUID(self.bob), "Halo", nonce)
        self.assertEqual(first["id"], again["id"])
        self.assertEqual(len(self.db.tables["community_dm_threads"]), 1)
        self.assertEqual(len(self.db.tables["community_dm_messages"]), 1)


DENIED = "Chat dengan dokter dibuka setelah janji konsultasi disetujui"


class DoctorFixture(unittest.IsolatedAsyncioTestCase):
    """Pasien, dua dokter terverifikasi, dan pembuat janji; tanpa tes sendiri."""

    async def asyncSetUp(self):
        self.db = FakeDmStore()
        self.patient, self.doctor, self.other_doctor = (str(uuid4()) for _ in range(3))
        for user_id, name in ((self.patient, "Pasien"), (self.doctor, "Dokter"), (self.other_doctor, "Dokter Lain")):
            await self.db.upsert("community_members", {"user_id": user_id, "display_name": name})
        self._member(self.doctor).update(role="doctor", doctor_status="approved")
        self._member(self.other_doctor).update(role="doctor", doctor_status="approved")
        self.service = CommunityDmService(self.db)

    def _member(self, user_id: str) -> dict:
        return next(row for row in self.db.tables["community_members"] if row["user_id"] == user_id)

    def _appointment(self, status: str, ended_ago: timedelta) -> dict:
        slot = {"id": str(uuid4()), "doctor_id": self.doctor,
                "ends_at": (datetime.now(timezone.utc) - ended_ago).isoformat()}
        appointment = {"id": str(uuid4()), "slot_id": slot["id"], "patient_id": self.patient,
                       "doctor_id": self.doctor, "status": status}
        self.db.tables["doctor_slots"].append(slot)
        self.db.tables["consultation_appointments"].append(appointment)
        return appointment


class DoctorChatPolicyTests(DoctorFixture):
    async def assertDenied(self, coroutine):
        with self.assertRaises(CommunityError) as raised:
            await coroutine
        self.assertEqual(raised.exception.status_code, 403)
        self.assertEqual(str(raised.exception), DENIED)

    async def test_patient_cannot_start_chat_with_doctor_without_appointment(self):
        await self.assertDenied(self.service.start(self.patient, UUID(self.doctor), "Halo", uuid4()))

    async def test_doctor_cannot_start_chat_with_patient_without_appointment(self):
        await self.assertDenied(self.service.start(self.doctor, UUID(self.patient), "Halo", uuid4()))

    async def test_requested_appointment_does_not_open_chat(self):
        self._appointment("requested", timedelta(hours=-1))
        await self.assertDenied(self.service.start(self.patient, UUID(self.doctor), "Halo", uuid4()))

    async def test_confirmed_appointment_opens_chat_for_both_sides(self):
        self._appointment("confirmed", timedelta(hours=-1))
        thread = await self.service.start(self.patient, UUID(self.doctor), "Halo dok", uuid4())
        self.assertEqual(thread["status"], "active")
        sent = await self.service.send(self.doctor, UUID(thread["id"]), "Silakan", uuid4())
        self.assertEqual(sent["body"], "Silakan")

    async def test_doctor_started_thread_is_active_for_the_patient_too(self):
        self._appointment("confirmed", timedelta(hours=-1))
        thread = await self.service.start(self.doctor, UUID(self.patient), "Halo pasien", uuid4())
        self.assertEqual(thread["status"], "active")
        sent = await self.service.send(self.patient, UUID(thread["id"]), "Terima kasih", uuid4())
        self.assertEqual(sent["body"], "Terima kasih")

    async def test_send_is_denied_after_window_but_history_stays_readable(self):
        appointment = self._appointment("confirmed", timedelta(hours=-1))
        thread = await self.service.start(self.patient, UUID(self.doctor), "Halo", uuid4())
        await self.service.decide(self.doctor, UUID(thread["id"]), True)
        slot = self.db.tables["doctor_slots"][0]
        slot["ends_at"] = (datetime.now(timezone.utc) - CHAT_WINDOW - timedelta(minutes=1)).isoformat()
        appointment["status"] = "completed"
        await self.assertDenied(self.service.send(self.patient, UUID(thread["id"]), "Telat", uuid4()))
        self.assertEqual(len(await self.service.list_messages(self.patient, UUID(thread["id"]))), 1)

    async def test_doctor_can_still_chat_patient_after_window(self):
        self._appointment("completed", CHAT_WINDOW + timedelta(days=30))
        thread = await self.service.start(self.doctor, UUID(self.patient), "Bagaimana kabarnya?", uuid4())
        self.assertEqual(thread["status"], "active")
        sent = await self.service.send(self.doctor, UUID(thread["id"]), "Tetap minum obat ya", uuid4())
        self.assertEqual(sent["body"], "Tetap minum obat ya")

    async def test_patient_is_still_denied_after_window_for_old_appointment(self):
        self._appointment("completed", CHAT_WINDOW + timedelta(days=30))
        await self.assertDenied(self.service.start(self.patient, UUID(self.doctor), "Halo", uuid4()))

    async def test_two_doctors_can_chat_without_appointment(self):
        thread = await self.service.start(self.doctor, UUID(self.other_doctor), "Rujukan", uuid4())
        self.assertEqual(thread["status"], "pending")

    async def test_suspended_doctor_is_still_gated(self):
        self._member(self.doctor).update(role="doctor_applicant", doctor_status="suspended")
        await self.assertDenied(self.service.start(self.patient, UUID(self.doctor), "Halo", uuid4()))

    async def test_chat_allowed_reports_policy_for_profile_payload(self):
        self.assertFalse(await CommunityService(self.db).chat_allowed(self.patient, self.doctor))
        self._appointment("completed", timedelta(days=1))
        self.assertTrue(await CommunityService(self.db).chat_allowed(self.patient, self.doctor))
        self.assertTrue(await CommunityService(self.db).chat_allowed(self.doctor, self.patient))


class DoctorDirectoryPayloadTests(DoctorFixture):
    def _open_slot(self, doctor_id: str, starts_in: timedelta) -> dict:
        start = datetime.now(timezone.utc) + starts_in
        slot = {"id": str(uuid4()), "doctor_id": doctor_id, "is_open": True,
                "starts_at": start.isoformat(), "ends_at": (start + timedelta(minutes=20)).isoformat()}
        self.db.tables["doctor_slots"].append(slot)
        return slot

    async def test_profile_chat_allowed_follows_policy_and_hides_for_self_and_guests(self):
        service = CommunityService(self.db)
        before = await service.profile_for_viewer(UUID(self.doctor), self.patient)
        self.assertFalse(before["chat_allowed"])
        self._appointment("confirmed", timedelta(hours=-1))
        after = await service.profile_for_viewer(UUID(self.doctor), self.patient)
        self.assertTrue(after["chat_allowed"])
        self.assertFalse((await service.profile_for_viewer(UUID(self.doctor), self.doctor))["chat_allowed"])
        self.assertFalse((await service.profile_for_viewer(UUID(self.doctor), None))["chat_allowed"])

    async def test_directory_lists_earliest_free_slot_per_doctor(self):
        late = self._open_slot(self.doctor, timedelta(days=3))
        booked = self._open_slot(self.doctor, timedelta(days=1))
        early_free = self._open_slot(self.doctor, timedelta(days=2))
        self.db.tables["consultation_appointments"].append(
            {"id": str(uuid4()), "slot_id": booked["id"], "patient_id": self.patient,
             "doctor_id": self.doctor, "status": "requested"})
        doctors = {row["user_id"]: row for row in await CommunityService(self.db).list_doctors(None)}
        self.assertEqual(doctors[self.doctor]["next_slot_at"], early_free["starts_at"])
        self.assertNotEqual(doctors[self.doctor]["next_slot_at"], late["starts_at"])
        self.assertIsNone(doctors[self.other_doctor]["next_slot_at"])


if __name__ == "__main__":
    unittest.main()
