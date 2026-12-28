from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from .constants import (
    CommunityError,
)

class CommunityModerationMixin:
    async def apply_doctor(
        self, user_id: str, specialty: str, license_reference: str,
        *, profession_type: str = "tenaga_medis", legal_name: str = "",
    ) -> dict:
        member = await self.member(user_id)
        if member["role"] in ("admin", "doctor"):
            raise CommunityError("Akun ini tidak perlu mengajukan verifikasi.", 409)
        rows = await self.db.patch("community_members", {"user_id": f"eq.{user_id}"}, {
            "specialty": specialty.strip(), "license_reference": license_reference.strip(),
            "profession_type": profession_type, "legal_name": legal_name.strip(),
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
        rows = await self.db.get("community_members", {
            "role": "eq.doctor_applicant", "order": "updated_at.desc", "limit": 100,
            "select": "user_id,display_name,bio,specialty,license_reference,profession_type,legal_name,proof_path,doctor_status,verification_note,updated_at",
        })
        result = []
        for row in rows:
            item = dict(row)
            item["has_proof"] = bool(item.pop("proof_path", None))
            result.append(item)
        return result

    async def list_admin_doctors(self, admin_id: str) -> list[dict]:
        await self.require_role(admin_id, "admin")
        rows = await self.db.get("community_members", {
            "or": "(role.eq.doctor,and(role.eq.doctor_applicant,doctor_status.eq.suspended))",
            "order": "display_name.asc",
            "limit": 100,
            "select": "user_id,display_name,bio,role,specialty,license_reference,profession_type,legal_name,doctor_status,verification_note,updated_at",
        })
        return rows

    async def set_doctor_status(self, admin_id: str, doctor_id: UUID, suspended: bool, note: str) -> dict:
        await self.require_role(admin_id, "admin")
        rows = await self.db.get("community_members", {"user_id": f"eq.{doctor_id}", "limit": 1})
        if not rows or rows[0]["role"] not in ("doctor", "doctor_applicant"):
            raise CommunityError("Akun dokter tidak ditemukan.", 404)
        target = rows[0]
        if suspended and target["role"] != "doctor":
            raise CommunityError("Hanya dokter terverifikasi yang dapat ditangguhkan.", 409)
        if not suspended and not (target["role"] == "doctor_applicant" and target["doctor_status"] == "suspended"):
            raise CommunityError("Akun ini tidak sedang ditangguhkan.", 409)
        updated = await self.db.patch("community_members", {"user_id": f"eq.{doctor_id}"}, {
            "role": "doctor_applicant" if suspended else "doctor",
            "doctor_status": "suspended" if suspended else "approved",
            "verification_note": note.strip(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        })
        await self.db.post("community_audit", {
            "actor_id": admin_id,
            "action": "doctor_suspended" if suspended else "doctor_reactivated",
            "target_id": str(doctor_id),
            "detail": note.strip(),
        })
        return self.public_member(updated[0], include_private=True)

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
        return self.public_member(updated[0], include_private=True)

    async def reports(self, admin_id: str) -> list[dict]:
        await self.require_role(admin_id, "admin")
        rows = await self.db.get("community_reports", {"status": "eq.open", "order": "created_at.desc", "limit": 100})
        if rows:
            posts = await self.db.get("community_posts", {
                "id": f"in.({','.join(sorted({row['post_id'] for row in rows}))})",
                "select": "id,author_id,anonymous,caption,image_path,hidden_at", "limit": 100,
            })
            indexed = {post["id"]: post for post in posts}
            members = await self._report_members(rows, posts)
            for row in rows:
                post = indexed.get(row["post_id"])
                row["post_caption"] = post["caption"] if post else "Posting tidak tersedia"
                if post and post.get("image_path") and not post.get("hidden_at"):
                    row["post_image_url"] = (
                        f"{self.db.base_url}/storage/v1/object/public/community-media/{post['image_path']}"
                    )
                self._attach_report_people(row, post, members)
        return rows

    async def _report_members(self, rows: list[dict], posts: list[dict]) -> dict[str, dict]:
        ids = {row["reporter_id"] for row in rows} | {post["author_id"] for post in posts}
        found = await self.db.get("community_members", {
            "user_id": f"in.({','.join(sorted(ids))})", "select": "user_id,username,display_name", "limit": 200,
        })
        return {member["user_id"]: member for member in found}

    @staticmethod
    def _attach_report_people(row: dict, post: dict | None, members: dict[str, dict]) -> None:
        """Admin melihat akun asli penulis (termasuk posting anonim) dan pelapor untuk keperluan moderasi."""
        for prefix, user_id in (("author", post["author_id"] if post else None), ("reporter", row["reporter_id"])):
            member = members.get(user_id) if user_id else None
            row[f"{prefix}_id"] = user_id
            row[f"{prefix}_name"] = (member.get("display_name") or member.get("username")) if member else None
            row[f"{prefix}_username"] = member.get("username") if member else None
        row["post_anonymous"] = bool(post and post.get("anonymous"))

    async def review_report(self, admin_id: str, report_id: UUID, hide: bool) -> None:
        await self.require_role(admin_id, "admin")
        reports = await self.db.get("community_reports", {"id": f"eq.{report_id}", "status": "eq.open", "limit": 1})
        if not reports:
            raise CommunityError("Laporan tidak ditemukan.", 404)
        if hide:
            posts = await self.db.get("community_posts", {"id": f"eq.{reports[0]['post_id']}", "limit": 1})
            if posts:
                media_paths = self._extract_media_paths(posts[0])
                if media_paths:
                    await self.db.delete_storage_objects("community-media", media_paths)
            await self.db.patch("community_posts", {"id": f"eq.{reports[0]['post_id']}"}, {"hidden_at": datetime.now(timezone.utc).isoformat()})
        await self.db.patch("community_reports", {"id": f"eq.{report_id}", "status": "eq.open"}, {
            "status": "hidden" if hide else "dismissed", "reviewed_by": admin_id,
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
        })
        await self.db.post("community_audit", {"actor_id": admin_id, "action": "post_hidden" if hide else "report_dismissed", "target_id": reports[0]["post_id"]})

    async def comment_reports(self, admin_id: str) -> list[dict]:
        await self.require_role(admin_id, "admin")
        rows = await self.db.get("community_comment_reports", {"status": "eq.open", "order": "created_at.desc", "limit": 100})
        if rows:
            comments = await self.db.get("community_comments", {
                "id": f"in.({','.join(sorted({row['comment_id'] for row in rows}))})",
                "select": "id,post_id,body,hidden_at,deleted_at", "limit": 100,
            })
            indexed = {c["id"]: c for c in comments}
            for row in rows:
                c = indexed.get(row["comment_id"])
                row["comment_body"] = c["body"] if c else "Komentar tidak tersedia"
                row["post_id"] = c.get("post_id") if c else None
        return rows

    async def review_comment_report(self, admin_id: str, report_id: UUID, hide: bool) -> None:
        await self.require_role(admin_id, "admin")
        reports = await self.db.get("community_comment_reports", {"id": f"eq.{report_id}", "status": "eq.open", "limit": 1})
        if not reports:
            raise CommunityError("Laporan komentar tidak ditemukan.", 404)
        if hide:
            await self.db.patch("community_comments", {"id": f"eq.{reports[0]['comment_id']}"}, {
                "hidden_at": datetime.now(timezone.utc).isoformat(),
            })
        await self.db.patch("community_comment_reports", {"id": f"eq.{report_id}", "status": "eq.open"}, {
            "status": "hidden" if hide else "dismissed",
            "reviewed_by": admin_id,
            "reviewed_at": datetime.now(timezone.utc).isoformat(),
        })
        await self.db.post("community_audit", {
            "actor_id": admin_id,
            "action": "comment_hidden" if hide else "comment_report_dismissed",
            "target_id": reports[0]["comment_id"],
        })

    async def list_audit_logs(self, admin_id: str, limit: int = 25) -> list[dict]:
        await self.require_role(admin_id, "admin")
        rows = await self.db.get("community_audit", {
            "order": "created_at.desc",
            "limit": min(max(limit, 1), 100),
            "select": "id,actor_id,action,target_id,detail,created_at",
        })
        if not rows:
            return []
        actors = await self.db.get("community_members", {
            "user_id": f"in.({','.join(sorted({r['actor_id'] for r in rows}))})",
            "select": "user_id,display_name",
        })
        names = {a["user_id"]: a["display_name"] for a in actors}
        for row in rows:
            row["actor_name"] = names.get(row["actor_id"], "Admin")
        return rows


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
