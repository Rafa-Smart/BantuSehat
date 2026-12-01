"""Community use cases. Keep identity and authorization outside HTTP handlers."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import httpx

from app.application.ports.community_store import CommunityStore


class CommunityError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


class CommunityService:
    def __init__(self, db: CommunityStore):
        self.db = db

    def ready(self) -> None:
        if not self.db.is_configured:
            raise CommunityError("Komunitas belum dikonfigurasi.", 503)

    async def limit(self, user_id: str, action: str, hourly: int) -> None:
        wait = await self.db.rpc("consume_community_action_limit", {
            "p_user_id": user_id, "p_action": action, "p_hour_limit": hourly,
        })
        if not isinstance(wait, int) or isinstance(wait, bool):
            raise CommunityError("Batas aktivitas belum dapat diperiksa.", 503)
        if wait > 0:
            raise CommunityError(f"Terlalu banyak aktivitas. Coba lagi dalam {wait} detik.", 429)

    async def member(self, user_id: str, *, create: bool = True) -> dict:
        self.ready()
        rows = await self.db.get("community_members", {"user_id": f"eq.{user_id}", "limit": 1})
        if rows:
            return rows[0]
        if not create:
            raise CommunityError("Profil komunitas tidak ditemukan.", 404)
        # Conflict-safe for two first requests from the same account.
        rows = await self.db.upsert("community_members", {
            "user_id": user_id, "display_name": f"Anggota {user_id[:8]}",
        })
        return rows[0]

    async def require_role(self, user_id: str, *roles: str) -> dict:
        member = await self.member(user_id)
        if member["role"] not in roles:
            raise CommunityError("Akses tidak diizinkan untuk akun ini.", 403)
        return member

    async def update_profile(self, user_id: str, display_name: str, bio: str) -> dict:
        await self.member(user_id)
        rows = await self.db.patch("community_members", {"user_id": f"eq.{user_id}"}, {
            "display_name": display_name.strip(), "bio": bio.strip(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        })
        return self.public_member(rows[0])

    @staticmethod
    def public_member(row: dict) -> dict:
        return {key: row.get(key) for key in ("user_id", "display_name", "bio", "role", "specialty", "doctor_status")}

    async def list_doctors(self, viewer_id: str | None = None) -> list[dict]:
        self.ready()
        rows = await self.db.get("community_members", {
            "role": "eq.doctor", "doctor_status": "eq.approved",
            "select": "user_id,display_name,bio,role,specialty,doctor_status", "order": "display_name.asc", "limit": 100,
        })
        doctors = [self.public_member(row) for row in rows]
        if viewer_id and doctors:
            follows = await self.db.get("community_follows", {
                "follower_id": f"eq.{viewer_id}",
                "followed_id": f"in.({','.join(doctor['user_id'] for doctor in doctors)})",
                "select": "followed_id", "limit": 100,
            })
            followed = {row["followed_id"] for row in follows}
            for doctor in doctors:
                doctor["viewer_is_following"] = doctor["user_id"] in followed
        return doctors

    async def list_posts(self, limit: int = 20, before: str | None = None,
                         viewer_id: str | None = None) -> list[dict]:
        self.ready()
        params = {"select": "id,author_id,caption,anonymous,image_path,created_at", "hidden_at": "is.null",
                  "order": "created_at.desc", "limit": min(max(limit, 1), 30)}
        if before:
            params["created_at"] = f"lt.{before}"
        posts = await self.db.get("community_posts", params)
        if not posts:
            return []
        ids = sorted({row["author_id"] for row in posts})
        people = await self.db.get("community_members", {
            "user_id": f"in.({','.join(ids)})", "select": "user_id,display_name,role,specialty",
        })
        names = {row["user_id"]: row for row in people}
        post_ids = [row["id"] for row in posts]
        likes = await self.db.get("community_likes", {
            "post_id": f"in.({','.join(post_ids)})", "select": "post_id", "limit": 1000,
        })
        counts: dict[str, int] = {}
        for like in likes:
            counts[like["post_id"]] = counts.get(like["post_id"], 0) + 1
        for post in posts:
            post["viewer_is_author"] = viewer_id == post["author_id"] if viewer_id else False
            author = names.get(post["author_id"], {})
            if post["anonymous"] and author.get("role") != "doctor":
                post["author"] = {"display_name": "Anggota anonim", "role": "patient"}
                post.pop("author_id", None)
            else:
                post["author"] = {key: author.get(key) for key in ("user_id", "display_name", "role", "specialty")}
            post["likes_count"] = counts.get(post["id"], 0)
            if post.get("image_path"):
                post["image_url"] = f"{self.db.base_url}/storage/v1/object/public/community-media/{post['image_path']}"
            post.pop("image_path", None)
        return posts

    async def create_post(self, user_id: str, caption: str, anonymous: bool) -> dict:
        member = await self.member(user_id)
        await self.limit(user_id, "post", 8)
        if member["role"] == "doctor_applicant" and member["doctor_status"] == "suspended":
            raise CommunityError("Akun ini sementara tidak dapat mengunggah.", 403)
        if member["role"] == "doctor":
            anonymous = False
        rows = await self.db.post("community_posts", {
            "author_id": user_id, "caption": caption.strip(), "anonymous": anonymous,
        })
        return rows[0]

    async def edit_post(self, user_id: str, post_id: UUID, caption: str) -> dict:
        posts = await self.db.get("community_posts", {
            "id": f"eq.{post_id}", "author_id": f"eq.{user_id}", "hidden_at": "is.null", "limit": 1,
        })
        if not posts:
            raise CommunityError("Posting tidak ditemukan atau bukan milik Anda.", 404)
        rows = await self.db.patch("community_posts", {"id": f"eq.{post_id}", "author_id": f"eq.{user_id}"}, {
            "caption": caption.strip(), "updated_at": datetime.now(timezone.utc).isoformat(),
        })
        return rows[0]

    async def delete_post(self, user_id: str, post_id: UUID) -> None:
        posts = await self.db.get("community_posts", {
            "id": f"eq.{post_id}", "author_id": f"eq.{user_id}", "limit": 1,
        })
        if not posts:
            raise CommunityError("Posting tidak ditemukan atau bukan milik Anda.", 404)
        image_path = posts[0].get("image_path")
        if image_path:
            await self.db.delete_storage_objects("community-media", [image_path])
        await self.db.delete("community_posts", {"id": f"eq.{post_id}", "author_id": f"eq.{user_id}"})

    async def upload_post_photo(self, user_id: str, post_id: UUID, image_bytes: bytes) -> str:
        self.ready()
        rows = await self.db.get("community_posts", {
            "id": f"eq.{post_id}", "author_id": f"eq.{user_id}", "limit": 1,
        })
        if not rows or rows[0]["hidden_at"] is not None:
            raise CommunityError("Posting tidak ditemukan.", 404)
        if rows[0].get("image_path"):
            raise CommunityError("Posting ini sudah memiliki foto.", 409)
        path = f"posts/{post_id}/{uuid4().hex}.jpg"
        await self.db.upload_storage_object("community-media", path, image_bytes, "image/jpeg")
        try:
            updated = await self.db.patch("community_posts", {
                "id": f"eq.{post_id}", "author_id": f"eq.{user_id}", "image_path": "is.null",
            }, {"image_path": path})
            if not updated:
                raise CommunityError("Foto posting sudah berubah.", 409)
        except Exception:
            await self.db.delete_storage_objects("community-media", [path])
            raise
        return f"{self.db.base_url}/storage/v1/object/public/community-media/{path}"

    async def follow(self, user_id: str, followed_id: UUID, following: bool) -> None:
        await self.member(user_id)
        await self.limit(user_id, "like", 120)
        if user_id == str(followed_id):
            raise CommunityError("Anda tidak dapat mengikuti akun sendiri.", 409)
        await self.member(str(followed_id), create=False)
        if following:
            await self.db.upsert("community_follows", {
                "follower_id": user_id, "followed_id": str(followed_id),
            })
        else:
            await self.db.delete("community_follows", {
                "follower_id": f"eq.{user_id}", "followed_id": f"eq.{followed_id}",
            })

    async def add_comment(self, user_id: str, post_id: UUID, body: str) -> dict:
        await self.member(user_id)
        await self.limit(user_id, "comment", 60)
        posts = await self.db.get("community_posts", {"id": f"eq.{post_id}", "hidden_at": "is.null", "limit": 1})
        if not posts:
            raise CommunityError("Posting tidak ditemukan.", 404)
        rows = await self.db.post("community_comments", {
            "post_id": str(post_id), "author_id": user_id, "body": body.strip(),
        })
        return rows[0]

    async def list_comments(self, post_id: UUID) -> list[dict]:
        self.ready()
        posts = await self.db.get("community_posts", {"id": f"eq.{post_id}", "hidden_at": "is.null", "limit": 1})
        if not posts:
            raise CommunityError("Posting tidak ditemukan.", 404)
        rows = await self.db.get("community_comments", {
            "post_id": f"eq.{post_id}", "hidden_at": "is.null", "order": "created_at.asc", "limit": 100,
        })
        if not rows:
            return []
        owners = await self.db.get("community_members", {
            "user_id": f"in.({','.join(sorted({r['author_id'] for r in rows}))})",
            "select": "user_id,display_name,role",
        })
        names = {r["user_id"]: r for r in owners}
        for row in rows:
            if posts[0]["anonymous"] and row["author_id"] == posts[0]["author_id"]:
                row["author"] = {"display_name": "Anggota anonim", "role": "patient"}
            else:
                row["author"] = names.get(row["author_id"], {"display_name": "Anggota"})
            row.pop("author_id", None)
        return rows

    async def like(self, user_id: str, post_id: UUID, liked: bool) -> None:
        await self.member(user_id)
        await self.limit(user_id, "like", 120)
        posts = await self.db.get("community_posts", {"id": f"eq.{post_id}", "hidden_at": "is.null", "limit": 1})
        if not posts:
            raise CommunityError("Posting tidak ditemukan.", 404)
        if liked:
            await self.db.upsert("community_likes", {"post_id": str(post_id), "user_id": user_id})
        else:
            await self.db.delete("community_likes", {"post_id": f"eq.{post_id}", "user_id": f"eq.{user_id}"})

    async def report(self, user_id: str, post_id: UUID, reason: str) -> None:
        await self.member(user_id)
        await self.limit(user_id, "report", 20)
        posts = await self.db.get("community_posts", {"id": f"eq.{post_id}", "hidden_at": "is.null", "limit": 1})
        if not posts:
            raise CommunityError("Posting tidak ditemukan.", 404)
        existing = await self.db.get("community_reports", {"reporter_id": f"eq.{user_id}", "post_id": f"eq.{post_id}", "limit": 1})
        if existing:
            raise CommunityError("Posting ini sudah Anda laporkan.", 409)
        await self.db.post("community_reports", {
            "reporter_id": user_id, "post_id": str(post_id), "reason": reason.strip(), "status": "open",
        })

    async def apply_doctor(self, user_id: str, specialty: str, license_reference: str) -> dict:
        member = await self.member(user_id)
        if member["role"] in ("admin", "doctor"):
            raise CommunityError("Akun ini tidak perlu mengajukan verifikasi.", 409)
        rows = await self.db.patch("community_members", {"user_id": f"eq.{user_id}"}, {
            "specialty": specialty.strip(), "license_reference": license_reference.strip(),
            "role": "doctor_applicant", "doctor_status": "pending", "verification_note": "",
            "proof_path": None,
        })
        if member.get("proof_path"):
            await self.db.delete_storage_objects("doctor-credentials", [member["proof_path"]])
        return self.public_member(rows[0])

    async def upload_doctor_proof(self, user_id: str, image_bytes: bytes) -> None:
        member = await self.require_role(user_id, "doctor_applicant")
        if member["doctor_status"] not in ("pending", "rejected"):
            raise CommunityError("Pengajuan dokter tidak sedang diperiksa.", 409)
        path = f"{user_id}/{uuid4().hex}.jpg"
        await self.db.upload_storage_object("doctor-credentials", path, image_bytes, "image/jpeg")
        try:
            updated = await self.db.patch("community_members", {
                "user_id": f"eq.{user_id}", "role": "eq.doctor_applicant",
            }, {"proof_path": path})
            if not updated:
                raise CommunityError("Pengajuan dokter sudah berubah.", 409)
        except Exception:
            await self.db.delete_storage_objects("doctor-credentials", [path])
            raise
        if member.get("proof_path"):
            await self.db.delete_storage_objects("doctor-credentials", [member["proof_path"]])

    async def doctor_proof(self, admin_id: str, doctor_id: UUID) -> bytes:
        await self.require_role(admin_id, "admin")
        rows = await self.db.get("community_members", {"user_id": f"eq.{doctor_id}", "limit": 1})
        if not rows or not rows[0].get("proof_path"):
            raise CommunityError("Bukti dokter tidak tersedia.", 404)
        return await self.db.download_storage_object("doctor-credentials", rows[0]["proof_path"])

    async def doctor_applications(self, admin_id: str) -> list[dict]:
        await self.require_role(admin_id, "admin")
        return await self.db.get("community_members", {
            "role": "eq.doctor_applicant", "order": "updated_at.desc", "limit": 100,
            "select": "user_id,display_name,bio,specialty,license_reference,proof_path,doctor_status,updated_at",
        })

    async def review_doctor(self, admin_id: str, doctor_id: UUID, approved: bool, note: str) -> dict:
        await self.require_role(admin_id, "admin")
        rows = await self.db.get("community_members", {"user_id": f"eq.{doctor_id}", "role": "eq.doctor_applicant", "limit": 1})
        if not rows:
            raise CommunityError("Pengajuan dokter tidak ditemukan.", 404)
        if approved and not rows[0].get("proof_path"):
            raise CommunityError("Calon dokter belum mengunggah bukti kewenangan.", 409)
        updated = await self.db.patch("community_members", {"user_id": f"eq.{doctor_id}", "role": "eq.doctor_applicant"}, {
            "role": "doctor" if approved else "doctor_applicant",
            "doctor_status": "approved" if approved else "rejected", "verification_note": note.strip(),
        })
        await self.db.post("community_audit", {"actor_id": admin_id, "action": "doctor_approved" if approved else "doctor_rejected", "target_id": str(doctor_id), "detail": note.strip()})
        return self.public_member(updated[0])

    async def reports(self, admin_id: str) -> list[dict]:
        await self.require_role(admin_id, "admin")
        rows = await self.db.get("community_reports", {"status": "eq.open", "order": "created_at.desc", "limit": 100})
        if rows:
            posts = await self.db.get("community_posts", {
                "id": f"in.({','.join(sorted({row['post_id'] for row in rows}))})",
                "select": "id,caption,image_path,hidden_at", "limit": 100,
            })
            indexed = {post["id"]: post for post in posts}
            for row in rows:
                post = indexed.get(row["post_id"])
                row["post_caption"] = post["caption"] if post else "Posting tidak tersedia"
                if post and post.get("image_path") and not post.get("hidden_at"):
                    row["post_image_url"] = (
                        f"{self.db.base_url}/storage/v1/object/public/community-media/{post['image_path']}"
                    )
        return rows

    async def review_report(self, admin_id: str, report_id: UUID, hide: bool) -> None:
        await self.require_role(admin_id, "admin")
        reports = await self.db.get("community_reports", {"id": f"eq.{report_id}", "status": "eq.open", "limit": 1})
        if not reports:
            raise CommunityError("Laporan tidak ditemukan.", 404)
        if hide:
            posts = await self.db.get("community_posts", {"id": f"eq.{reports[0]['post_id']}", "limit": 1})
            if posts and posts[0].get("image_path"):
                await self.db.delete_storage_objects("community-media", [posts[0]["image_path"]])
            await self.db.patch("community_posts", {"id": f"eq.{reports[0]['post_id']}"}, {"hidden_at": datetime.now(timezone.utc).isoformat()})
        await self.db.patch("community_reports", {"id": f"eq.{report_id}", "status": "eq.open"}, {
            "status": "hidden" if hide else "dismissed", "reviewed_by": admin_id,
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
        })
        await self.db.post("community_audit", {"actor_id": admin_id, "action": "post_hidden" if hide else "report_dismissed", "target_id": reports[0]["post_id"]})

    async def slots(self, doctor_id: UUID) -> list[dict]:
        self.ready()
        slots = await self.db.get("doctor_slots", {
            "doctor_id": f"eq.{doctor_id}", "is_open": "eq.true",
            "starts_at": f"gt.{datetime.now(timezone.utc).isoformat()}",
            "order": "starts_at.asc", "limit": 100,
        })
        if not slots:
            return []
        active = await self.db.get("consultation_appointments", {
            "slot_id": f"in.({','.join(row['id'] for row in slots)})",
            "status": "in.(requested,confirmed)", "select": "slot_id", "limit": 100,
        })
        booked_ids = {row["slot_id"] for row in active}
        return [row for row in slots if row["id"] not in booked_ids]

    async def create_slot(self, doctor_id: str, start: datetime) -> dict:
        await self.require_role(doctor_id, "doctor")
        await self.limit(doctor_id, "slot", 100)
        start = start.astimezone(timezone.utc)
        if not datetime.now(timezone.utc) + timedelta(minutes=30) <= start <= datetime.now(timezone.utc) + timedelta(days=60):
            raise CommunityError("Jadwal harus 30 menit sampai 60 hari dari sekarang.")
        rows = await self.db.post("doctor_slots", {
            "doctor_id": doctor_id, "starts_at": start.isoformat(),
            "ends_at": (start + timedelta(minutes=20)).isoformat(),
        })
        return rows[0]

    async def close_slot(self, doctor_id: str, slot_id: UUID) -> None:
        await self.require_role(doctor_id, "doctor")
        try:
            closed = await self.db.rpc("close_community_doctor_slot", {
                "p_doctor": doctor_id, "p_slot": str(slot_id),
            })
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 400:
                raise CommunityError("Jadwal sudah dipesan. Proses janji terlebih dahulu.", 409) from exc
            raise
        if closed is not True:
            raise CommunityError("Jadwal tidak ditemukan atau sudah ditutup.", 404)

    async def book(self, patient_id: str, slot_id: UUID, note: str) -> dict:
        await self.member(patient_id)
        await self.limit(patient_id, "book", 10)
        rows = await self.db.get("doctor_slots", {"id": f"eq.{slot_id}", "is_open": "eq.true", "limit": 1})
        if not rows or datetime.fromisoformat(rows[0]["starts_at"].replace("Z", "+00:00")) <= datetime.now(timezone.utc):
            raise CommunityError("Jadwal ini sudah tidak tersedia.", 409)
        if rows[0]["doctor_id"] == patient_id:
            raise CommunityError("Dokter tidak dapat memesan jadwal sendiri.", 409)
        await self.require_role(rows[0]["doctor_id"], "doctor")
        try:
            booked = await self.db.rpc("book_community_consultation", {
                "p_slot": str(slot_id), "p_patient": patient_id, "p_note": note.strip(),
            })
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 409:
                raise CommunityError("Jadwal baru saja dipesan. Pilih waktu lain.", 409) from exc
            if exc.response.status_code == 400:
                raise CommunityError("Jadwal atau kuota bulan ini sudah tidak tersedia.", 409) from exc
            raise
        return booked[0] if isinstance(booked, list) else booked

    async def appointments(self, user_id: str) -> list[dict]:
        member = await self.member(user_id)
        field = "doctor_id" if member["role"] == "doctor" else "patient_id"
        return await self.db.get("consultation_appointments", {
            field: f"eq.{user_id}", "order": "created_at.desc", "limit": 100,
            "select": "id,slot_id,patient_id,doctor_id,status,note,created_at,doctor_slots(starts_at,ends_at)",
        })

    async def appointment(self, user_id: str, appointment_id: UUID) -> dict:
        rows = await self.db.get("consultation_appointments", {"id": f"eq.{appointment_id}", "limit": 1})
        if not rows:
            raise CommunityError("Janji tidak ditemukan.", 404)
        row = rows[0]
        if user_id not in (row["doctor_id"], row["patient_id"]):
            raise CommunityError("Janji ini bukan milik akun Anda.", 403)
        return row

    async def change_appointment(self, user_id: str, appointment_id: UUID, action: str) -> dict:
        row = await self.appointment(user_id, appointment_id)
        if action in ("confirm", "decline") and (user_id != row["doctor_id"] or row["status"] != "requested"):
            raise CommunityError("Permintaan ini tidak dapat diproses.", 409)
        if action == "cancel" and row["status"] not in ("requested", "confirmed"):
            raise CommunityError("Janji ini tidak dapat dibatalkan.", 409)
        if action in ("confirm", "cancel"):
            slots = await self.db.get("doctor_slots", {"id": f"eq.{row['slot_id']}", "limit": 1})
            start = datetime.fromisoformat(slots[0]["starts_at"].replace("Z", "+00:00")) if slots else None
            if start is None or start - timedelta(minutes=5) <= datetime.now(timezone.utc):
                raise CommunityError("Janji sudah memasuki waktu konsultasi.", 409)
        if action == "confirm":
            await self.require_role(user_id, "doctor")
        if action not in ("confirm", "decline", "cancel"):
            raise CommunityError("Tindakan tidak dikenal.")
        next_status = {"confirm": "confirmed", "decline": "declined", "cancel": "cancelled"}[action]
        updated = await self.db.patch("consultation_appointments", {
            "id": f"eq.{appointment_id}", "status": f"eq.{row['status']}",
        }, {"status": next_status, "updated_at": datetime.now(timezone.utc).isoformat()})
        if not updated:
            raise CommunityError("Status janji sudah berubah. Muat ulang halaman.", 409)
        return updated[0]

    async def usage(self, admin_id: str) -> dict:
        await self.require_role(admin_id, "admin")
        now = datetime.now(timezone.utc)
        month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        next_month = (month_start + timedelta(days=32)).replace(day=1)
        rows = await self.db.get("consultation_appointments", {
            "select": "id,doctor_slots!inner(starts_at)",
            "status": "in.(requested,confirmed)",
            "doctor_slots.starts_at": f"gte.{month_start.isoformat()}",
            "limit": 1000,
        })
        reserved = sum(
            datetime.fromisoformat(row["doctor_slots"]["starts_at"].replace("Z", "+00:00")) < next_month
            for row in rows
        )
        return {"month": month_start.strftime("%Y-%m"), "reserved_sessions": reserved,
                "estimated_reserved_participant_minutes": reserved * 40,
                "booking_limit": 220, "remaining_booking_slots": max(0, 220 - reserved)}
