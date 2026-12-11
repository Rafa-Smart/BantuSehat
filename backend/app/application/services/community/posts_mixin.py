from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import httpx

from app.application.ports.community_store import CommunityStore
from .constants import (
    ALLOWED_MEDIA_MIME,
    COMMUNITY_RATE_LIMIT_ACTIONS,
    DELETED_COMMENT_PLACEHOLDER,
    MAX_COMMENT_DEPTH,
    MAX_IMAGE_BYTES,
    MAX_POST_MEDIA_ITEMS,
    MAX_POST_VIDEO_ITEMS,
    MAX_VIDEO_BYTES,
    VALID_COMMENT_SORTS,
    VALID_FEED_SORTS,
    CommunityError,
)

class CommunityPostsMixin:
    def _format_rpc_post(self, row: dict) -> dict:
        post = {
            "id": row["id"],
            "caption": row["caption"],
            "anonymous": bool(row.get("anonymous")),
            "created_at": row["created_at"],
            "likes_count": int(row.get("like_count") or 0),
            "comments_count": int(row.get("comment_count") or 0),
            "viewer_is_author": bool(row.get("viewer_is_author")),
            "viewer_liked": bool(row.get("viewer_liked")),
            "viewer_saved": bool(row.get("viewer_saved")),
            "author": {
                "display_name": row.get("author_display_name") or "Anggota",
                "role": row.get("author_role") or "patient",
            },
        }
        if not (post["anonymous"] and post["author"]["role"] != "doctor"):
            post["author"]["user_id"] = row.get("author_user_id")
            post["author"]["specialty"] = row.get("author_specialty")
        media_items = self._hydrate_media(row.get("media_items"), row.get("image_path"))
        if media_items:
            post["media_items"] = media_items
            first_image = next((m["url"] for m in media_items if m["type"] == "image"), None)
            if first_image:
                post["image_url"] = first_image
        return post

    def _hydrate_media(self, raw_items: object, legacy_image_path: str | None) -> list[dict]:
        items: list[dict] = []
        seen_paths: set[str] = set()
        if isinstance(raw_items, list):
            for entry in raw_items:
                if not isinstance(entry, dict):
                    continue
                path = str(entry.get("path") or "").strip()
                if not path or path in seen_paths:
                    continue
                seen_paths.add(path)
                media_type = "video" if entry.get("type") == "video" else "image"
                mime = str(entry.get("mime") or ("video/mp4" if media_type == "video" else "image/jpeg"))
                items.append({
                    "url": f"{self.db.base_url}/storage/v1/object/public/community-media/{path}",
                    "type": media_type,
                    "mime": mime,
                })
        if legacy_image_path and legacy_image_path not in seen_paths:
            items.insert(0, {
                "url": f"{self.db.base_url}/storage/v1/object/public/community-media/{legacy_image_path}",
                "type": "image",
                "mime": "image/jpeg",
            })
        return items

    @staticmethod
    def _extract_media_paths(post: dict) -> list[str]:
        paths: list[str] = []
        if post.get("image_path"):
            paths.append(str(post["image_path"]))
        raw_items = post.get("media_items")
        if isinstance(raw_items, list):
            for entry in raw_items:
                if isinstance(entry, dict) and entry.get("path"):
                    path = str(entry["path"])
                    if path not in paths:
                        paths.append(path)
        return paths

    async def _hydrate_posts(self, posts: list[dict], viewer_id: str | None) -> list[dict]:
        if not posts:
            return []
        ids = sorted({row["author_id"] for row in posts})
        people = await self.db.get("community_members", {
            "user_id": f"in.({','.join(ids)})", "select": "user_id,display_name,role,specialty",
        })
        names = {row["user_id"]: row for row in people}
        post_ids = [row["id"] for row in posts]
        likes = await self.db.get("community_likes", {
            "post_id": f"in.({','.join(post_ids)})", "select": "post_id,user_id", "limit": 1000,
        })
        like_counts: dict[str, int] = {}
        viewer_liked_ids: set[str] = set()
        for like in likes:
            pid = like["post_id"]
            like_counts[pid] = like_counts.get(pid, 0) + 1
            if viewer_id and like.get("user_id") == viewer_id:
                viewer_liked_ids.add(pid)

        comment_counts: dict[str, int] = {}
        try:
            comments = await self.db.get("community_comments", {
                "post_id": f"in.({','.join(post_ids)})", "hidden_at": "is.null",
                "select": "post_id,deleted_at", "limit": 1000,
            })
            for item in comments:
                if item.get("deleted_at") is None:
                    pid = item["post_id"]
                    comment_counts[pid] = comment_counts.get(pid, 0) + 1
        except Exception:
            comment_counts = {}

        viewer_saved_ids: set[str] = set()
        if viewer_id:
            try:
                saves = await self.db.get("community_saves", {
                    "user_id": f"eq.{viewer_id}",
                    "post_id": f"in.({','.join(post_ids)})",
                    "select": "post_id", "limit": 100,
                })
                viewer_saved_ids = {s["post_id"] for s in saves}
            except Exception:
                viewer_saved_ids = set()

        result: list[dict] = []
        for raw in posts:
            post = dict(raw)
            post["viewer_is_author"] = viewer_id == post["author_id"] if viewer_id else False
            author = names.get(post["author_id"], {})
            if post["anonymous"] and author.get("role") != "doctor":
                post["author"] = {"display_name": "Anggota anonim", "role": "patient"}
                post.pop("author_id", None)
            else:
                post["author"] = {key: author.get(key) for key in ("user_id", "display_name", "role", "specialty")}
            post["likes_count"] = int(post.get("like_count")) if post.get("like_count") is not None else like_counts.get(post["id"], 0)
            post["comments_count"] = int(post.get("comment_count")) if post.get("comment_count") is not None else comment_counts.get(post["id"], 0)
            post.pop("like_count", None)
            post.pop("comment_count", None)
            post["viewer_liked"] = post["id"] in viewer_liked_ids
            post["viewer_saved"] = post["id"] in viewer_saved_ids
            media_items = self._hydrate_media(post.get("media_items"), post.get("image_path"))
            if media_items:
                post["media_items"] = media_items
                first_image = next((m["url"] for m in media_items if m["type"] == "image"), None)
                if first_image:
                    post["image_url"] = first_image
            else:
                post.pop("media_items", None)
            post.pop("image_path", None)
            result.append(post)
        return result

    async def list_posts(self, limit: int = 20, before: str | None = None,
                         viewer_id: str | None = None, sort: str = "new",
                         offset: int = 0, search: str = "") -> list[dict]:
        self.ready()
        safe_sort = sort if sort in VALID_FEED_SORTS else "new"
        safe_limit = min(max(limit, 1), 30)
        safe_offset = min(max(offset, 0), 100)
        safe_search = search.strip().replace("%", "").replace("_", "").replace("*", "")[:100]
        try:
            rpc_rows = None if safe_search else await self.db.rpc("community_feed", {
                "p_viewer": viewer_id,
                "p_sort": safe_sort,
                "p_limit": safe_limit,
                "p_offset": safe_offset,
                "p_before": before,
            })
            if isinstance(rpc_rows, list):
                return [self._format_rpc_post(row) for row in rpc_rows]
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code not in (400, 404):
                raise
        except Exception:
            pass

        params = {"select": "id,author_id,caption,anonymous,image_path,media_items,created_at", "hidden_at": "is.null",
                  "order": "created_at.desc", "limit": safe_limit}
        if safe_search:
            params["caption"] = f"ilike.*{safe_search}*"
            params["offset"] = safe_offset
        if before and safe_sort == "new":
            params["created_at"] = f"lt.{before}"
        posts = await self.db.get("community_posts", params)
        hydrated = await self._hydrate_posts(posts, viewer_id)
        if safe_sort == "top":
            hydrated.sort(key=lambda p: (p["likes_count"], p["created_at"]), reverse=True)
        elif safe_sort == "hot":
            now = datetime.now(timezone.utc)
            def hot_score(p: dict) -> float:
                try:
                    ts = datetime.fromisoformat(str(p["created_at"]).replace("Z", "+00:00"))
                    age_h = max((now - ts).total_seconds() / 3600.0, 0.0)
                except ValueError:
                    age_h = 0.0
                return (p["likes_count"] + 2 * p["comments_count"]) / ((age_h + 2.0) ** 1.5)
            hydrated.sort(key=lambda p: (hot_score(p), p["created_at"]), reverse=True)
        return hydrated

    async def get_post(self, post_id: UUID, viewer_id: str | None = None) -> dict:
        self.ready()
        rows = await self.db.get("community_posts", {
            "id": f"eq.{post_id}",
            "hidden_at": "is.null",
            "select": "id,author_id,caption,anonymous,image_path,media_items,created_at",
            "limit": 1,
        })
        if not rows:
            raise CommunityError("Posting tidak ditemukan.", 404)
        hydrated = await self._hydrate_posts(rows, viewer_id)
        return hydrated[0]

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

    async def upload_post_photo(self, user_id: str, post_id: UUID, image_bytes: bytes) -> dict:
        self.ready()
        rows = await self.db.get("community_posts", {
            "id": f"eq.{post_id}", "author_id": f"eq.{user_id}", "limit": 1,
        })
        if not rows or rows[0]["hidden_at"] is not None:
            raise CommunityError("Posting tidak ditemukan.", 404)
        post = rows[0]
        existing_raw = list(post.get("media_items") or [])
        if not existing_raw and post.get("image_path"):
            existing_raw = [{"path": post["image_path"], "type": "image", "mime": "image/jpeg"}]
        if len(existing_raw) >= MAX_POST_MEDIA_ITEMS:
            raise CommunityError(f"Maksimal {MAX_POST_MEDIA_ITEMS} media per posting.", 409)
        path = f"posts/{post_id}/{uuid4().hex}.jpg"
        await self.db.upload_storage_object("community-media", path, image_bytes, "image/jpeg")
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
            await self.db.delete_storage_objects("community-media", [path])
            raise
        hydrated = self._hydrate_media(next_items, patch_data.get("image_path") or post.get("image_path"))
        return {
            "image_url": f"{self.db.base_url}/storage/v1/object/public/community-media/{path}",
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
        rows = await self.db.get("community_posts", {
            "id": f"eq.{post_id}", "author_id": f"eq.{user_id}", "limit": 1,
        })
        if not rows or rows[0]["hidden_at"] is not None:
            raise CommunityError("Posting tidak ditemukan.", 404)
        post = rows[0]
        existing_raw = list(post.get("media_items") or [])
        if not existing_raw and post.get("image_path"):
            existing_raw = [{"path": post["image_path"], "type": "image", "mime": "image/jpeg"}]
        if len(existing_raw) >= MAX_POST_MEDIA_ITEMS:
            raise CommunityError(f"Maksimal {MAX_POST_MEDIA_ITEMS} media per posting.", 409)
        if is_video and sum(1 for item in existing_raw if item.get("type") == "video") >= MAX_POST_VIDEO_ITEMS:
            raise CommunityError("Maksimal 1 video per posting.", 409)
        path = f"posts/{post_id}/{uuid4().hex}.{ext}"
        signed = await self.db.create_signed_upload_url("community-media", path)
        return {
            "signed_url": signed["signed_url"],
            "token": signed["token"],
            "path": path,
            "media_type": "video" if is_video else "image",
            "content_type": content_type,
        }

    async def confirm_post_media(
        self, user_id: str, post_id: UUID, path: str, content_type: str
    ) -> dict:
        self.ready()
        if content_type not in ALLOWED_MEDIA_MIME:
            raise CommunityError("Format media tidak didukung.", 415)
        expected_prefix = f"posts/{post_id}/"
        if not path.startswith(expected_prefix) or ".." in path:
            raise CommunityError("Path media tidak valid.", 400)
        rows = await self.db.get("community_posts", {
            "id": f"eq.{post_id}", "author_id": f"eq.{user_id}", "limit": 1,
        })
        if not rows or rows[0]["hidden_at"] is not None:
            raise CommunityError("Posting tidak ditemukan.", 404)
        if not await self.db.storage_object_exists("community-media", path):
            raise CommunityError("Berkas media belum ditemukan di penyimpanan.", 404)
        post = rows[0]
        existing_raw = list(post.get("media_items") or [])
        if not existing_raw and post.get("image_path"):
            existing_raw = [{"path": post["image_path"], "type": "image", "mime": "image/jpeg"}]
        if len(existing_raw) >= MAX_POST_MEDIA_ITEMS:
            await self.db.delete_storage_objects("community-media", [path])
            raise CommunityError(f"Maksimal {MAX_POST_MEDIA_ITEMS} media per posting.", 409)
        media_type = "video" if content_type.startswith("video/") else "image"
        if media_type == "video" and sum(1 for item in existing_raw if item.get("type") == "video") >= MAX_POST_VIDEO_ITEMS:
            await self.db.delete_storage_objects("community-media", [path])
            raise CommunityError("Maksimal 1 video per posting.", 409)
        next_items = [*existing_raw, {"path": path, "type": media_type, "mime": content_type}]
        patch_data: dict = {"media_items": next_items}
        if media_type == "image" and not post.get("image_path"):
            patch_data["image_path"] = path
        updated = await self.db.patch("community_posts", {
            "id": f"eq.{post_id}", "author_id": f"eq.{user_id}",
        }, patch_data)
        if not updated:
            await self.db.delete_storage_objects("community-media", [path])
            raise CommunityError("Media posting gagal disimpan.", 409)
        return {
            "url": f"{self.db.base_url}/storage/v1/object/public/community-media/{path}",
            "media_items": self._hydrate_media(next_items, patch_data.get("image_path") or post.get("image_path")),
        }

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

    async def list_saved_posts(self, user_id: str, limit: int = 20) -> list[dict]:
        await self.member(user_id)
        safe_limit = min(max(limit, 1), 30)
        saves = await self.db.get("community_saves", {
            "user_id": f"eq.{user_id}",
            "select": "post_id,created_at",
            "order": "created_at.desc",
            "limit": safe_limit,
        })
        if not saves:
            return []
        saved_order = [row["post_id"] for row in saves]
        posts = await self.db.get("community_posts", {
            "id": f"in.({','.join(saved_order)})",
            "hidden_at": "is.null",
            "select": "id,author_id,caption,anonymous,image_path,media_items,created_at",
            "limit": safe_limit,
        })
        hydrated = await self._hydrate_posts(posts, user_id)
        by_id = {p["id"]: p for p in hydrated}
        ordered = []
        for pid in saved_order:
            item = by_id.get(pid)
            if item:
                item["viewer_saved"] = True
                ordered.append(item)
        return ordered

    async def list_liked_posts(self, user_id: str, limit: int = 20) -> list[dict]:
        await self.member(user_id)
        safe_limit = min(max(limit, 1), 30)
        likes = await self.db.get("community_likes", {
            "user_id": f"eq.{user_id}", "select": "post_id,created_at",
            "order": "created_at.desc", "limit": safe_limit,
        })
        if not likes:
            return []
        ids = [row["post_id"] for row in likes]
        posts = await self.db.get("community_posts", {
            "id": f"in.({','.join(ids)})", "hidden_at": "is.null",
            "select": "id,author_id,caption,anonymous,image_path,media_items,created_at", "limit": safe_limit,
        })
        hydrated = {post["id"]: post for post in await self._hydrate_posts(posts, user_id)}
        return [hydrated[pid] for pid in ids if pid in hydrated]

    async def list_followed_posts(self, user_id: str, limit: int = 20) -> list[dict]:
        await self.member(user_id)
        safe_limit = min(max(limit, 1), 30)
        follows = await self.db.get("community_follows", {
            "follower_id": f"eq.{user_id}", "select": "followed_id", "limit": 100,
        })
        if not follows:
            return []
        authors = sorted({row["followed_id"] for row in follows})
        posts = await self.db.get("community_posts", {
            "author_id": f"in.({','.join(authors)})", "hidden_at": "is.null",
            "select": "id,author_id,caption,anonymous,image_path,media_items,created_at",
            "order": "created_at.desc", "limit": safe_limit,
        })
        return await self._hydrate_posts(posts, user_id)

