from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest import IsolatedAsyncioTestCase
from unittest.mock import AsyncMock
from uuid import uuid4

from app.application.services.community_service import CommunityError, CommunityService
from app.application.services.consultation_video_service import ConsultationVideoService
from app.application.ports.video_gateway import VideoUnavailable


class CommunityServiceTests(IsolatedAsyncioTestCase):
    def setUp(self):
        self.db = SimpleNamespace(
            is_configured=True,
            base_url="https://example.supabase.co",
            get=AsyncMock(), post=AsyncMock(), patch=AsyncMock(), rpc=AsyncMock(),
            upload_storage_object=AsyncMock(), delete_storage_objects=AsyncMock(),
        )
        self.service = CommunityService(self.db)

    async def test_search_filters_captions_in_database(self):
        self.db.get.return_value = []
        result = await self.service.list_posts(search="tekanan darah")
        self.assertEqual(result, [])
        self.db.rpc.assert_not_awaited()
        self.db.get.assert_awaited_once()
        table, params = self.db.get.await_args.args
        self.assertEqual(table, "community_posts")
        self.assertEqual(params["caption"], "ilike.*tekanan darah*")

    async def test_anonymous_post_hides_author_identity(self):
        author = str(uuid4())
        post_id = str(uuid4())

        async def rows(table, params):
            if table == "community_posts":
                return [{"id": post_id, "author_id": author, "caption": "Cerita",
                         "anonymous": True, "image_path": None, "created_at": "2026-12-01T00:00:00Z"}]
            if table == "community_members":
                return [{"user_id": author, "display_name": "Nama asli", "role": "patient"}]
            return []

        self.db.get.side_effect = rows
        posts = await self.service.list_posts()
        self.assertEqual(posts[0]["author"]["display_name"], "Anggota anonim")
        self.assertNotIn("author_id", posts[0])
        self.assertNotIn("Nama asli", str(posts[0]))

    async def test_post_photo_url_does_not_reveal_author_id(self):
        author = str(uuid4())
        post_id = uuid4()
        self.db.get.return_value = [{"id": str(post_id), "author_id": author,
                                     "hidden_at": None, "image_path": None}]
        self.db.patch.return_value = [{"id": str(post_id)}]
        result = await self.service.upload_post_photo(author, post_id, b"synthetic-jpeg")
        url = result["image_url"]
        self.assertNotIn(author, url)
        self.assertIn(str(post_id), url)
        self.assertEqual(result["media_items"][0]["type"], "image")
        self.db.upload_storage_object.assert_awaited_once()

    async def test_video_upload_url_enforces_mime_size_and_single_video(self):
        author = str(uuid4())
        post_id = uuid4()
        self.db.create_signed_upload_url = AsyncMock(
            return_value={"signed_url": "u", "token": "t", "path": "p"})
        self.db.get.return_value = [{
            "id": str(post_id), "author_id": author, "hidden_at": None,
            "image_path": None, "media_items": []}]
        with self.assertRaises(CommunityError):
            await self.service.create_media_upload_url(author, post_id, "application/pdf", 10)
        with self.assertRaises(CommunityError):
            await self.service.create_media_upload_url(author, post_id, "video/mp4", 26 * 1024 * 1024)
        ok = await self.service.create_media_upload_url(author, post_id, "video/mp4", 1024)
        self.assertEqual(ok["media_type"], "video")
        self.db.get.return_value = [{
            "id": str(post_id), "author_id": author, "hidden_at": None, "image_path": None,
            "media_items": [{"path": f"posts/{post_id}/a.mp4", "type": "video", "mime": "video/mp4"}]}]
        with self.assertRaises(CommunityError):
            await self.service.create_media_upload_url(author, post_id, "video/mp4", 1024)

    async def test_confirm_media_rejects_foreign_path(self):
        author = str(uuid4())
        post_id = uuid4()
        self.db.storage_object_exists = AsyncMock(return_value=True)
        self.db.get.return_value = [{
            "id": str(post_id), "author_id": author, "hidden_at": None,
            "image_path": None, "media_items": []}]
        with self.assertRaises(CommunityError):
            await self.service.confirm_post_media(
                author, post_id, f"posts/{uuid4()}/x.mp4", "video/mp4")

    async def test_patient_cannot_create_doctor_slot(self):
        user_id = str(uuid4())
        self.db.get.return_value = [{"user_id": user_id, "role": "patient"}]
        with self.assertRaises(CommunityError) as caught:
            await self.service.create_slot(user_id, datetime.now(timezone.utc) + timedelta(days=1))
        self.assertEqual(caught.exception.status_code, 403)
        self.db.post.assert_not_awaited()

    async def test_booking_uses_atomic_database_function(self):
        patient = str(uuid4())
        doctor = str(uuid4())
        slot = uuid4()

        async def rows(table, params):
            if table == "community_members":
                requested = params["user_id"].removeprefix("eq.")
                return [{"user_id": requested, "role": "doctor" if requested == doctor else "patient"}]
            return [{"id": str(slot), "doctor_id": doctor, "starts_at":
                     (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()}]

        self.db.get.side_effect = rows
        async def rpc(name, payload):
            if name == "consume_community_action_limit":
                return 0
            return [{"id": str(uuid4()), "status": "requested"}]

        self.db.rpc.side_effect = rpc
        booked = await self.service.book(patient, slot, "")
        self.assertEqual(booked["status"], "requested")
        self.assertEqual(self.db.rpc.await_args_list[-1].args[0], "book_community_consultation")
        self.db.post.assert_not_awaited()

    async def test_doctor_closes_slot_atomically(self):
        doctor = str(uuid4())
        slot = uuid4()
        self.db.get.return_value = [{"user_id": doctor, "role": "doctor"}]
        self.db.rpc.return_value = True
        await self.service.close_slot(doctor, slot)
        self.db.rpc.assert_awaited_once_with("close_community_doctor_slot", {
            "p_doctor": doctor, "p_slot": str(slot),
        })
        self.db.patch.assert_not_awaited()

    async def test_patient_cannot_close_doctor_slot(self):
        patient = str(uuid4())
        self.db.get.return_value = [{"user_id": patient, "role": "patient"}]
        with self.assertRaises(CommunityError) as caught:
            await self.service.close_slot(patient, uuid4())
        self.assertEqual(caught.exception.status_code, 403)
        self.db.patch.assert_not_awaited()


class ConsultationVideoServiceTests(IsolatedAsyncioTestCase):
    async def test_completed_room_is_closed_only_if_it_belongs_to_the_appointment(self):
        appointment_id = uuid4()
        daily = SimpleNamespace(close_room=AsyncMock())
        service = ConsultationVideoService(SimpleNamespace(), daily)
        completed = {"status": "completed", "patient_id": "patient", "doctor_id": "doctor"}
        await service.close_completed_room(appointment_id, {**completed, "daily_room_name": "unrelated"})
        daily.close_room.assert_not_awaited()
        name = f"bs-{appointment_id.hex}"
        await service.close_completed_room(appointment_id, {**completed, "daily_room_name": name})
        daily.close_room.assert_awaited_once_with(name, ["patient", "doctor"])

    async def test_non_participant_cannot_receive_daily_token(self):
        community = SimpleNamespace(appointment=AsyncMock(side_effect=CommunityError("Bukan peserta", 403)))
        daily = SimpleNamespace(ensure_room=AsyncMock(), token=AsyncMock())
        service = ConsultationVideoService(community, daily)
        with self.assertRaises(CommunityError) as caught:
            await service.join_credentials(str(uuid4()), uuid4())
        self.assertEqual(caught.exception.status_code, 403)
        daily.ensure_room.assert_not_awaited()
        daily.token.assert_not_awaited()

    async def test_early_join_does_not_create_room(self):
        doctor = str(uuid4())
        patient = str(uuid4())
        slot_id = str(uuid4())
        appointment = {"id": str(uuid4()), "status": "confirmed", "doctor_id": doctor,
                       "patient_id": patient, "slot_id": slot_id}
        community = SimpleNamespace(
            appointment=AsyncMock(return_value=appointment),
            require_role=AsyncMock(),
            close_if_no_show=AsyncMock(side_effect=lambda row: row),
            db=SimpleNamespace(get=AsyncMock(return_value=[{
                "starts_at": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat(),
                "ends_at": (datetime.now(timezone.utc) + timedelta(days=1, minutes=20)).isoformat(),
            }])),
        )
        daily = SimpleNamespace(ensure_room=AsyncMock(), token=AsyncMock())
        service = ConsultationVideoService(community, daily)
        with self.assertRaises(CommunityError) as caught:
            await service.join_credentials(patient, uuid4())
        self.assertEqual(caught.exception.status_code, 409)
        daily.ensure_room.assert_not_awaited()
        daily.token.assert_not_awaited()

    async def test_daily_unavailable_returns_service_error(self):
        doctor = str(uuid4())
        patient = str(uuid4())
        appointment_id = uuid4()
        start = datetime.now(timezone.utc) - timedelta(minutes=1)
        community = SimpleNamespace(
            appointment=AsyncMock(return_value={
                "status": "confirmed", "doctor_id": doctor, "patient_id": patient,
                "slot_id": str(uuid4()),
            }),
            require_role=AsyncMock(),
            close_if_no_show=AsyncMock(side_effect=lambda row: row),
            member=AsyncMock(return_value={"display_name": "Pasien demo"}),
            db=SimpleNamespace(get=AsyncMock(return_value=[{
                "starts_at": start.isoformat(),
                "ends_at": (start + timedelta(minutes=20)).isoformat(),
            }])),
        )
        daily = SimpleNamespace(
            ensure_room=AsyncMock(side_effect=VideoUnavailable("Video belum dikonfigurasi")),
            token=AsyncMock(),
        )
        with self.assertRaises(CommunityError) as caught:
            await ConsultationVideoService(community, daily).join_credentials(patient, appointment_id)
        self.assertEqual(caught.exception.status_code, 503)
        daily.token.assert_not_awaited()

    async def test_join_credentials_saves_room_metadata_and_returns_starts_at(self):
        doctor = str(uuid4())
        patient = str(uuid4())
        appointment_id = uuid4()
        start = datetime.now(timezone.utc) - timedelta(minutes=1)
        appointment = {
            "status": "confirmed", "doctor_id": doctor, "patient_id": patient,
            "slot_id": str(uuid4()), "daily_room_name": None,
        }

        async def save_room(_table, _filters, updates):
            appointment.update(updates)

        patch_mock = AsyncMock(side_effect=save_room)
        community = SimpleNamespace(
            appointment=AsyncMock(return_value=appointment),
            require_role=AsyncMock(),
            close_if_no_show=AsyncMock(side_effect=lambda row: row),
            member=AsyncMock(return_value={"display_name": "Pasien demo"}),
            db=SimpleNamespace(
                get=AsyncMock(return_value=[{
                    "starts_at": start.isoformat(),
                    "ends_at": (start + timedelta(minutes=20)).isoformat(),
                }]),
                patch=patch_mock,
            ),
        )
        daily = SimpleNamespace(
            ensure_room=AsyncMock(return_value="https://bantusehat.daily.co/bs-room"),
            token=AsyncMock(return_value="tok-123"),
        )
        res = await ConsultationVideoService(community, daily).join_credentials(patient, appointment_id)
        self.assertEqual(res["room_url"], "https://bantusehat.daily.co/bs-room")
        self.assertEqual(res["token"], "tok-123")
        self.assertIn("starts_at", res)
        self.assertEqual(patch_mock.await_count, 2)  # kedatangan pasien + metadata ruang
        self.assertIn("patient_joined_at", [call.args[2] for call in patch_mock.await_args_list][0])

    async def test_patient_late_more_than_five_minutes_gets_closed_schedule(self):
        patient, doctor = str(uuid4()), str(uuid4())
        start = datetime.now(timezone.utc) - timedelta(minutes=6)
        community = SimpleNamespace(
            appointment=AsyncMock(return_value={
                "status": "confirmed", "doctor_id": doctor, "patient_id": patient, "slot_id": str(uuid4()),
            }),
            require_role=AsyncMock(),
            close_if_no_show=AsyncMock(side_effect=lambda row: {**row, "status": "no_show"}),
            db=SimpleNamespace(get=AsyncMock(return_value=[{
                "starts_at": start.isoformat(), "ends_at": (start + timedelta(minutes=20)).isoformat(),
            }])),
        )
        daily = SimpleNamespace(ensure_room=AsyncMock(), token=AsyncMock())
        with self.assertRaises(CommunityError) as caught:
            await ConsultationVideoService(community, daily).join_credentials(patient, uuid4())
        self.assertEqual(caught.exception.status_code, 410)
        daily.ensure_room.assert_not_awaited()

    async def test_completion_during_join_closes_room_and_does_not_return_token(self):
        appointment_id = uuid4()
        appointment = {
            "status": "confirmed", "doctor_id": "doctor", "patient_id": "patient",
            "slot_id": str(uuid4()), "daily_room_name": None,
        }
        start = datetime.now(timezone.utc) - timedelta(minutes=1)
        community = SimpleNamespace(
            appointment=AsyncMock(side_effect=[appointment, {**appointment, "status": "completed"}]),
            require_role=AsyncMock(),
            close_if_no_show=AsyncMock(side_effect=lambda row: row),
            member=AsyncMock(return_value={"display_name": "Pasien demo"}),
            db=SimpleNamespace(
                get=AsyncMock(return_value=[{
                    "starts_at": start.isoformat(),
                    "ends_at": (start + timedelta(minutes=20)).isoformat(),
                }]),
                patch=AsyncMock(return_value=[]),
            ),
        )
        daily = SimpleNamespace(
            ensure_room=AsyncMock(return_value="https://bantusehat.daily.co/bs-room"),
            token=AsyncMock(return_value="tok-123"),
            close_room=AsyncMock(),
        )

        with self.assertRaises(CommunityError) as caught:
            await ConsultationVideoService(community, daily).join_credentials("patient", appointment_id)

        self.assertEqual(caught.exception.status_code, 410)
        daily.close_room.assert_awaited_once_with(f"bs-{appointment_id.hex}", ["patient", "doctor"])

    async def test_complete_rejected_before_session_opens_and_appointment_detail_enforces_owner(self):
        doctor = str(uuid4())
        patient = str(uuid4())
        stranger = str(uuid4())
        appt_id = uuid4()
        slot_id = str(uuid4())
        db = SimpleNamespace(
            is_configured=True,
            base_url="https://example.supabase.co",
            get=AsyncMock(), post=AsyncMock(), patch=AsyncMock(), rpc=AsyncMock(),
        )
        svc = CommunityService(db)
        future_start = (datetime.now(timezone.utc) + timedelta(hours=2)).isoformat()

        async def get_side_effect(table, params):
            if table == "consultation_appointments":
                return [{
                    "id": str(appt_id), "slot_id": slot_id, "patient_id": patient,
                    "doctor_id": doctor, "status": "confirmed", "note": "Pusing",
                    "doctor_note": "",
                }]
            if table == "community_members":
                return [
                    {"user_id": doctor, "role": "doctor", "display_name": "dr. Sari", "specialty": "Umum"},
                    {"user_id": patient, "role": "patient", "display_name": "Budi", "specialty": ""},
                ]
            if table == "doctor_slots":
                return [{"id": slot_id, "starts_at": future_start}]
            return []

        db.get.side_effect = get_side_effect
        with self.assertRaises(CommunityError) as caught:
            await svc.appointment_detail(stranger, appt_id)
        self.assertEqual(caught.exception.status_code, 403)

        detail = await svc.appointment_detail(patient, appt_id)
        self.assertEqual(detail["doctor_name"], "dr. Sari")
        self.assertEqual(detail["patient_name"], "Budi")
        self.assertIn("server_now", detail)

        with self.assertRaises(CommunityError) as caught_complete:
            await svc.change_appointment(doctor, appt_id, "complete")
        self.assertEqual(caught_complete.exception.status_code, 409)
