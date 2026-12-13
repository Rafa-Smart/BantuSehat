from __future__ import annotations

from uuid import UUID, uuid4

from .constants import (
    ALLOWED_MEDIA_MIME,
    MAX_IMAGE_BYTES,
    MAX_POST_MEDIA_ITEMS,
    MAX_POST_VIDEO_ITEMS,
    MAX_VIDEO_BYTES,
    CommunityError,
)
from .post_hydration import media_url

MEDIA_BUCKET = "community-media"


def _existing_media(post: dict) -> list:
    existing_raw = list(post.get("media_items") or [])
    if not existing_raw and post.get("image_path"):
        existing_raw = [{"path": post["image_path"], "type": "image", "mime": "image/jpeg"}]
    return existing_raw


def _video_count(items: list) -> int:
    return sum(1 for item in items if item.get("type") == "video")


class CommunityPostsMediaMixin:
    """Photo upload, signed media upload URLs and media confirmation for a member's own post."""

    async def _own_visible_post(self, user_id: str, post_id: UUID) -> dict:
        rows = await self.db.get("community_posts", {
            "id": f"eq.{post_id}", "author_id": f"eq.{user_id}", "limit": 1,
        })
        if not rows or rows[0]["hidden_at"] is not None:
            raise CommunityError("Posting tidak ditemukan.", 404)
        return rows[0]

    async def upload_post_photo(self, user_id: str, post_id: UUID, image_bytes: bytes) -> dict:
        self.ready()
        post = await self._own_visible_post(user_id, post_id)
        existing_raw = _existing_media(post)
        if len(existing_raw) >= MAX_POST_MEDIA_ITEMS:
            raise CommunityError(f"Maksimal {MAX_POST_MEDIA_ITEMS} media per posting.", 409)
        path = f"posts/{post_id}/{uuid4().hex}.jpg"
        await self.db.upload_storage_object(MEDIA_BUCKET, path, image_bytes, "image/jpeg")
        next_items = [*existing_raw, {"path": path, "type": "image", "mime": "image/jpeg"}]
        patch_data: dict = {"media_items": next_items}
        if not post.get("image_path"):
            patch_data["image_path"] = path
        try:
            updated = await self.db.patch("community_posts", {
                "id": f"eq.{post_id}", "author_id": f"eq.{user_id}",
            }, patch_data)
            if not updated:
                raise CommunityError("Foto posting gagal diperbarui.", 409)
        except Exception:
            await self.db.delete_storage_objects(MEDIA_BUCKET, [path])
            raise
        hydrated = self._hydrate_media(next_items, patch_data.get("image_path") or post.get("image_path"))
        return {
            "image_url": media_url(self.db.base_url, path),
            "media_items": hydrated,
        }

    async def create_media_upload_url(
        self, user_id: str, post_id: UUID, content_type: str, size_bytes: int
    ) -> dict:
        self.ready()
        ext = ALLOWED_MEDIA_MIME.get(content_type)
        if not ext:
            raise CommunityError("Format media harus JPEG, PNG, WebP, MP4, WebM, atau MOV.", 415)
        is_video = content_type.startswith("video/")
        max_bytes = MAX_VIDEO_BYTES if is_video else MAX_IMAGE_BYTES
        if size_bytes <= 0 or size_bytes > max_bytes:
            limit_mb = max_bytes // (1024 * 1024)
            raise CommunityError(f"Ukuran {'video' if is_video else 'foto'} maksimal {limit_mb} MB.", 413)
        post = await self._own_visible_post(user_id, post_id)
        existing_raw = _existing_media(post)
        if len(existing_raw) >= MAX_POST_MEDIA_ITEMS:
            raise CommunityError(f"Maksimal {MAX_POST_MEDIA_ITEMS} media per posting.", 409)
        if is_video and _video_count(existing_raw) >= MAX_POST_VIDEO_ITEMS:
            raise CommunityError("Maksimal 1 video per posting.", 409)
        path = f"posts/{post_id}/{uuid4().hex}.{ext}"
        signed = await self.db.create_signed_upload_url(MEDIA_BUCKET, path)
        return {
            "signed_url": signed["signed_url"],
            "token": signed["token"],
            "path": path,
            "media_type": "video" if is_video else "image",
            "content_type": content_type,
        }

    async def _reject_media(self, path: str, message: str) -> None:
        await self.db.delete_storage_objects(MEDIA_BUCKET, [path])
        raise CommunityError(message, 409)

    async def confirm_post_media(
        self, user_id: str, post_id: UUID, path: str, content_type: str
    ) -> dict:
        self.ready()
        if content_type not in ALLOWED_MEDIA_MIME:
            raise CommunityError("Format media tidak didukung.", 415)
        expected_prefix = f"posts/{post_id}/"
        if not path.startswith(expected_prefix) or ".." in path:
            raise CommunityError("Path media tidak valid.", 400)
        post = await self._own_visible_post(user_id, post_id)
        if not await self.db.storage_object_exists(MEDIA_BUCKET, path):
            raise CommunityError("Berkas media belum ditemukan di penyimpanan.", 404)
        existing_raw = _existing_media(post)
        if len(existing_raw) >= MAX_POST_MEDIA_ITEMS:
            await self._reject_media(path, f"Maksimal {MAX_POST_MEDIA_ITEMS} media per posting.")
        media_type = "video" if content_type.startswith("video/") else "image"
        if media_type == "video" and _video_count(existing_raw) >= MAX_POST_VIDEO_ITEMS:
            await self._reject_media(path, "Maksimal 1 video per posting.")
        next_items = [*existing_raw, {"path": path, "type": media_type, "mime": content_type}]
        patch_data: dict = {"media_items": next_items}
        if media_type == "image" and not post.get("image_path"):
            patch_data["image_path"] = path
        updated = await self.db.patch("community_posts", {
            "id": f"eq.{post_id}", "author_id": f"eq.{user_id}",
        }, patch_data)
        if not updated:
            await self._reject_media(path, "Media posting gagal disimpan.")
        return {
            "url": media_url(self.db.base_url, path),
            "media_items": self._hydrate_media(next_items, patch_data.get("image_path") or post.get("image_path")),
        }
