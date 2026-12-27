from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID, uuid4

from .constants import (
    COMMUNITY_RATE_LIMIT_ACTIONS,
    CommunityError,
)
from .post_hydration import media_url
from .posts_media_mixin import MEDIA_BUCKET

class CommunityCoreMixin:
    def ready(self) -> None:
        if not self.db.is_configured:
            raise CommunityError("Komunitas belum dikonfigurasi.", 503)

    async def limit(self, user_id: str, action: str, hourly: int) -> None:
        if action not in COMMUNITY_RATE_LIMIT_ACTIONS:
            raise CommunityError("Kebijakan batas aktivitas tidak valid.", 500)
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

    def public_member(self, row: dict, *, include_private: bool = False) -> dict:
        data = {
            key: row.get(key)
            for key in ("user_id", "username", "display_name", "bio", "role", "specialty", "doctor_status")
        }
        avatar_path = row.get("avatar_path")
        data["avatar_url"] = media_url(self.db.base_url, avatar_path) if avatar_path else None
        if include_private:
            data["verification_note"] = row.get("verification_note") or ""
            data["has_proof"] = bool(row.get("proof_path"))
            data["profession_type"] = row.get("profession_type") or "tenaga_medis"
            data["legal_name"] = row.get("legal_name") or ""
        return data

    async def follow_counts(self, member_id: str) -> dict:
        rows = await self.db.rpc("community_follow_counts", {"p_user_id": member_id})
        row = rows[0] if isinstance(rows, list) and rows else {}
        return {
            "followers_count": int(row.get("followers_count") or 0),
            "following_count": int(row.get("following_count") or 0),
        }

    async def upload_avatar(self, user_id: str, image_bytes: bytes) -> dict:
        self.ready()
        member = await self.member(user_id)
        path = f"avatars/{user_id}/{uuid4().hex}.jpg"
        await self.db.upload_storage_object(MEDIA_BUCKET, path, image_bytes, "image/jpeg")
        old_path = member.get("avatar_path")
        try:
            updated = await self.db.patch("community_members", {"user_id": f"eq.{user_id}"}, {
                "avatar_path": path, "updated_at": datetime.now(timezone.utc).isoformat(),
            })
            if not updated:
                raise CommunityError("Foto profil gagal disimpan.", 409)
        except Exception:
            await self.db.delete_storage_objects(MEDIA_BUCKET, [path])
            raise
        if old_path:
            await self.db.delete_storage_objects(MEDIA_BUCKET, [old_path])
        return {"avatar_url": media_url(self.db.base_url, path)}

    async def list_doctors(self, viewer_id: str | None = None) -> list[dict]:
        self.ready()
        rows = await self.db.get("community_members", {
            "role": "eq.doctor", "doctor_status": "eq.approved",
            "select": "user_id,username,display_name,bio,role,specialty,doctor_status,avatar_path", "order": "display_name.asc", "limit": 100,
        })
        doctors = [self.public_member(row) for row in rows]
        next_slots = await self.next_slot_by_doctor([doctor["user_id"] for doctor in doctors])
        for doctor in doctors:
            doctor["next_slot_at"] = next_slots.get(doctor["user_id"])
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

    async def public_profile(self, member_id: UUID, viewer_id: str | None = None) -> dict:
        self.ready()
        rows = await self.db.get("community_members", {"user_id": f"eq.{member_id}", "limit": 1})
        if not rows:
            raise CommunityError("Profil anggota tidak ditemukan.", 404)
        profile = self.public_member(rows[0])
        profile.update(await self.follow_counts(str(member_id)))
        profile["viewer_is_self"] = viewer_id == str(member_id)
        if viewer_id and viewer_id != str(member_id):
            follows = await self.db.get("community_follows", {
                "follower_id": f"eq.{viewer_id}", "followed_id": f"eq.{member_id}", "limit": 1,
            })
            profile["viewer_is_following"] = bool(follows)
        return profile

    async def profile_for_viewer(self, member_id: UUID, viewer_id: str | None = None) -> dict:
        """Profil publik ditambah `chat_allowed`: apakah penonton boleh mengirim DM ke anggota ini."""
        profile = await self.public_profile(member_id, viewer_id)
        profile["chat_allowed"] = bool(viewer_id) and not profile["viewer_is_self"] and await self.chat_allowed(
            viewer_id, str(member_id),
        )
        return profile

    async def public_member_posts(self, member_id: UUID, viewer_id: str | None = None,
                                  limit: int = 20, before: str | None = None) -> list[dict]:
        await self.public_profile(member_id, viewer_id)
        params = {
            "author_id": f"eq.{member_id}", "anonymous": "eq.false", "hidden_at": "is.null",
            "select": "id,author_id,caption,anonymous,image_path,media_items,created_at",
            "order": "created_at.desc", "limit": min(max(limit, 1), 30),
        }
        if before:
            params["created_at"] = f"lt.{before}"
        posts = await self.db.get("community_posts", params)
        return await self._hydrate_posts(posts, viewer_id)

