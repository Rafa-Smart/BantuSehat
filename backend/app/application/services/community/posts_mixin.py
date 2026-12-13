from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from .constants import CommunityError
from .post_hydration import extract_media_paths
from .posts_media_mixin import CommunityPostsMediaMixin
from .posts_query_mixin import CommunityPostsQueryMixin


class CommunityPostsMixin(CommunityPostsQueryMixin, CommunityPostsMediaMixin):
    """Post authoring, follows and saves; reads live in posts_query_mixin, media in posts_media_mixin."""

    # Kept as a method so moderation_mixin can keep calling self._extract_media_paths.
    @staticmethod
    def _extract_media_paths(post: dict) -> list[str]:
        return extract_media_paths(post)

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
        media_paths = self._extract_media_paths(posts[0])
        if media_paths:
            await self.db.delete_storage_objects("community-media", media_paths)
        await self.db.delete("community_posts", {"id": f"eq.{post_id}", "author_id": f"eq.{user_id}"})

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

    async def save_post(self, user_id: str, post_id: UUID, saved: bool) -> None:
        await self.member(user_id)
        await self.limit(user_id, "save", 120)
        posts = await self.db.get("community_posts", {"id": f"eq.{post_id}", "hidden_at": "is.null", "limit": 1})
        if not posts:
            raise CommunityError("Posting tidak ditemukan.", 404)
        if saved:
            await self.db.upsert("community_saves", {"post_id": str(post_id), "user_id": user_id})
        else:
            await self.db.delete("community_saves", {"post_id": f"eq.{post_id}", "user_id": f"eq.{user_id}"})
