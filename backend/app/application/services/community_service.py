"""Community use cases. Keep identity and authorization outside HTTP handlers."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import httpx

from app.application.ports.community_store import CommunityStore


COMMUNITY_RATE_LIMIT_ACTIONS = frozenset({
    "post",
    "comment",
    "report",
    "like",
    "book",
    "slot",
    "save",
    "comment_like",
    "comment_edit",
    "dm_start",
    "dm_send",
})

VALID_FEED_SORTS = frozenset({"new", "hot", "top"})
VALID_COMMENT_SORTS = frozenset({"best", "new"})
MAX_COMMENT_DEPTH = 3
DELETED_COMMENT_PLACEHOLDER = "[Komentar dihapus]"
MAX_POST_MEDIA_ITEMS = 5
MAX_POST_VIDEO_ITEMS = 1
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_VIDEO_BYTES = 25 * 1024 * 1024
ALLOWED_MEDIA_MIME = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
}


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

    @staticmethod
    def public_member(row: dict, *, include_private: bool = False) -> dict:
        data = {
            key: row.get(key)
            for key in ("user_id", "display_name", "bio", "role", "specialty", "doctor_status")
        }
        if include_private:
            data["verification_note"] = row.get("verification_note") or ""
            data["has_proof"] = bool(row.get("proof_path"))
        return data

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

    async def public_profile(self, member_id: UUID, viewer_id: str | None = None) -> dict:
        self.ready()
        rows = await self.db.get("community_members", {"user_id": f"eq.{member_id}", "limit": 1})
        if not rows:
            raise CommunityError("Profil anggota tidak ditemukan.", 404)
        profile = self.public_member(rows[0])
        profile["viewer_is_self"] = viewer_id == str(member_id)
        if viewer_id and viewer_id != str(member_id):
            follows = await self.db.get("community_follows", {
                "follower_id": f"eq.{viewer_id}", "followed_id": f"eq.{member_id}", "limit": 1,
            })
            profile["viewer_is_following"] = bool(follows)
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
                         offset: int = 0) -> list[dict]:
        self.ready()
        safe_sort = sort if sort in VALID_FEED_SORTS else "new"
        safe_limit = min(max(limit, 1), 30)
        safe_offset = min(max(offset, 0), 100)
        try:
            rpc_rows = await self.db.rpc("community_feed", {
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

    async def add_comment(self, user_id: str, post_id: UUID, body: str,
                          parent_id: UUID | None = None) -> dict:
        await self.member(user_id)
        await self.limit(user_id, "comment", 60)
        posts = await self.db.get("community_posts", {"id": f"eq.{post_id}", "hidden_at": "is.null", "limit": 1})
        if not posts:
            raise CommunityError("Posting tidak ditemukan.", 404)
        payload: dict = {
            "post_id": str(post_id), "author_id": user_id, "body": body.strip(),
        }
        if parent_id is not None:
            parents = await self.db.get("community_comments", {
                "id": f"eq.{parent_id}", "post_id": f"eq.{post_id}",
                "hidden_at": "is.null", "limit": 1,
            })
            if not parents or parents[0].get("deleted_at") is not None:
                raise CommunityError("Komentar induk tidak ditemukan.", 404)
            parent = parents[0]
            parent_depth = int(parent.get("depth") or 0)
            if parent_depth >= MAX_COMMENT_DEPTH:
                # Clamp replies beyond depth 3 so threads stay readable on mobile & web.
                payload["parent_id"] = parent.get("parent_id") or str(parent_id)
                payload["depth"] = MAX_COMMENT_DEPTH
            else:
                payload["parent_id"] = str(parent_id)
                payload["depth"] = parent_depth + 1
        rows = await self.db.post("community_comments", payload)
        return rows[0]

    async def list_comments(self, post_id: UUID, viewer_id: str | None = None,
                            sort: str = "best") -> list[dict]:
        self.ready()
        safe_sort = sort if sort in VALID_COMMENT_SORTS else "best"
        posts = await self.db.get("community_posts", {"id": f"eq.{post_id}", "hidden_at": "is.null", "limit": 1})
        if not posts:
            raise CommunityError("Posting tidak ditemukan.", 404)
        rows = await self.db.get("community_comments", {
            "post_id": f"eq.{post_id}", "hidden_at": "is.null", "order": "created_at.asc", "limit": 200,
        })
        if not rows:
            return []
        owners = await self.db.get("community_members", {
            "user_id": f"in.({','.join(sorted({r['author_id'] for r in rows}))})",
            "select": "user_id,display_name,role",
        })
        names = {r["user_id"]: r for r in owners}
        comment_ids = [r["id"] for r in rows]
        like_counts: dict[str, int] = {}
        viewer_liked_ids: set[str] = set()
        try:
            likes = await self.db.get("community_comment_likes", {
                "comment_id": f"in.({','.join(comment_ids)})", "select": "comment_id,user_id", "limit": 1000,
            })
            for item in likes:
                cid = item["comment_id"]
                like_counts[cid] = like_counts.get(cid, 0) + 1
                if viewer_id and item.get("user_id") == viewer_id:
                    viewer_liked_ids.add(cid)
        except Exception:
            pass

        enriched: list[dict] = []
        for raw in rows:
            row = dict(raw)
            is_deleted = row.get("deleted_at") is not None
            row["viewer_is_author"] = (not is_deleted) and bool(viewer_id and row["author_id"] == viewer_id)
            if is_deleted:
                row["body"] = DELETED_COMMENT_PLACEHOLDER
                row["author"] = {"display_name": "Dihapus", "role": "patient"}
            elif posts[0]["anonymous"] and row["author_id"] == posts[0]["author_id"]:
                row["author"] = {"display_name": "Anggota anonim", "role": "patient"}
            else:
                row["author"] = names.get(row["author_id"], {"display_name": "Anggota"})
            row.pop("author_id", None)
            row["parent_id"] = row.get("parent_id")
            row["depth"] = int(row.get("depth") or 0)
            row["likes_count"] = int(row.get("like_count")) if row.get("like_count") is not None else like_counts.get(row["id"], 0)
            row.pop("like_count", None)
            row["viewer_liked"] = row["id"] in viewer_liked_ids
            row["edited_at"] = row.get("edited_at")
            row["deleted_at"] = row.get("deleted_at")
            enriched.append(row)

        if safe_sort == "best":
            roots = [c for c in enriched if not c.get("parent_id")]
            children = [c for c in enriched if c.get("parent_id")]
            roots.sort(key=lambda c: (-c["likes_count"], c.get("created_at", "")))
            return roots + children
        roots = [c for c in enriched if not c.get("parent_id")]
        children = [c for c in enriched if c.get("parent_id")]
        roots.sort(key=lambda c: c.get("created_at", ""), reverse=True)
        return roots + children

    async def edit_comment(self, user_id: str, comment_id: UUID, body: str) -> dict:
        await self.member(user_id)
        await self.limit(user_id, "comment_edit", 60)
        rows = await self.db.get("community_comments", {
            "id": f"eq.{comment_id}", "author_id": f"eq.{user_id}", "hidden_at": "is.null", "limit": 1,
        })
        if not rows or rows[0].get("deleted_at") is not None:
            raise CommunityError("Komentar tidak ditemukan atau bukan milik Anda.", 404)
        updated = await self.db.patch("community_comments", {
            "id": f"eq.{comment_id}", "author_id": f"eq.{user_id}",
        }, {
            "body": body.strip(),
            "edited_at": datetime.now(timezone.utc).isoformat(),
        })
        return updated[0]

    async def delete_comment(self, user_id: str, comment_id: UUID) -> None:
        await self.member(user_id)
        rows = await self.db.get("community_comments", {
            "id": f"eq.{comment_id}", "author_id": f"eq.{user_id}", "hidden_at": "is.null", "limit": 1,
        })
        if not rows or rows[0].get("deleted_at") is not None:
            raise CommunityError("Komentar tidak ditemukan atau bukan milik Anda.", 404)
        await self.db.patch("community_comments", {
            "id": f"eq.{comment_id}", "author_id": f"eq.{user_id}",
        }, {
            "body": DELETED_COMMENT_PLACEHOLDER,
            "deleted_at": datetime.now(timezone.utc).isoformat(),
        })

    async def like_comment(self, user_id: str, comment_id: UUID, liked: bool) -> None:
        await self.member(user_id)
        await self.limit(user_id, "comment_like", 120)
        rows = await self.db.get("community_comments", {
            "id": f"eq.{comment_id}", "hidden_at": "is.null", "limit": 1,
        })
        if not rows or rows[0].get("deleted_at") is not None:
            raise CommunityError("Komentar tidak ditemukan.", 404)
        if liked:
            await self.db.upsert("community_comment_likes", {
                "comment_id": str(comment_id), "user_id": user_id,
            })
        else:
            await self.db.delete("community_comment_likes", {
                "comment_id": f"eq.{comment_id}", "user_id": f"eq.{user_id}",
            })

    async def report_comment(self, user_id: str, comment_id: UUID, reason: str) -> None:
        await self.member(user_id)
        await self.limit(user_id, "report", 20)
        rows = await self.db.get("community_comments", {
            "id": f"eq.{comment_id}", "hidden_at": "is.null", "limit": 1,
        })
        if not rows or rows[0].get("deleted_at") is not None:
            raise CommunityError("Komentar tidak ditemukan.", 404)
        existing = await self.db.get("community_comment_reports", {
            "reporter_id": f"eq.{user_id}", "comment_id": f"eq.{comment_id}", "limit": 1,
        })
        if existing:
            raise CommunityError("Komentar ini sudah Anda laporkan.", 409)
        await self.db.post("community_comment_reports", {
            "reporter_id": user_id, "comment_id": str(comment_id),
            "reason": reason.strip(), "status": "open",
        })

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
        rows = await self.db.get("community_members", {
            "role": "eq.doctor_applicant", "order": "updated_at.desc", "limit": 100,
            "select": "user_id,display_name,bio,specialty,license_reference,proof_path,doctor_status,verification_note,updated_at",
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
            "select": "user_id,display_name,bio,role,specialty,license_reference,doctor_status,verification_note,updated_at",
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
        rows = await self.db.get("consultation_appointments", {
            field: f"eq.{user_id}", "order": "created_at.desc", "limit": 100,
            "select": "id,slot_id,patient_id,doctor_id,status,note,doctor_note,created_at,doctor_slots(starts_at,ends_at)",
        })
        if not rows:
            return []
        participant_ids = sorted({r["patient_id"] for r in rows} | {r["doctor_id"] for r in rows})
        people = await self.db.get("community_members", {
            "user_id": f"in.({','.join(participant_ids)})",
            "select": "user_id,display_name,specialty",
        })
        names = {p["user_id"]: p for p in people}
        for row in rows:
            patient = names.get(row["patient_id"], {})
            doctor = names.get(row["doctor_id"], {})
            row["patient_name"] = patient.get("display_name") or "Pasien"
            row["doctor_name"] = doctor.get("display_name") or "Dokter"
            row["doctor_specialty"] = doctor.get("specialty") or ""
        return rows

    async def appointment(self, user_id: str, appointment_id: UUID) -> dict:
        rows = await self.db.get("consultation_appointments", {"id": f"eq.{appointment_id}", "limit": 1})
        if not rows:
            raise CommunityError("Janji tidak ditemukan.", 404)
        row = rows[0]
        if user_id not in (row["doctor_id"], row["patient_id"]):
            raise CommunityError("Janji ini bukan milik akun Anda.", 403)
        return row

    async def appointment_detail(self, user_id: str, appointment_id: UUID) -> dict:
        rows = await self.db.get("consultation_appointments", {
            "id": f"eq.{appointment_id}",
            "select": "id,slot_id,patient_id,doctor_id,status,note,doctor_note,daily_room_name,daily_room_expires_at,created_at,doctor_slots(starts_at,ends_at)",
            "limit": 1,
        })
        if not rows:
            raise CommunityError("Janji tidak ditemukan.", 404)
        row = rows[0]
        if user_id not in (row["doctor_id"], row["patient_id"]):
            raise CommunityError("Janji ini bukan milik akun Anda.", 403)
        people = await self.db.get("community_members", {
            "user_id": f"in.({row['patient_id']},{row['doctor_id']})",
            "select": "user_id,display_name,specialty",
        })
        names = {p["user_id"]: p for p in people}
        patient = names.get(row["patient_id"], {})
        doctor = names.get(row["doctor_id"], {})
        row["patient_name"] = patient.get("display_name") or "Pasien"
        row["doctor_name"] = doctor.get("display_name") or "Dokter"
        row["doctor_specialty"] = doctor.get("specialty") or ""
        row["server_now"] = datetime.now(timezone.utc).isoformat()
        return row

    async def change_appointment(self, user_id: str, appointment_id: UUID, action: str) -> dict:
        row = await self.appointment(user_id, appointment_id)
        if action in ("confirm", "decline") and (user_id != row["doctor_id"] or row["status"] != "requested"):
            raise CommunityError("Permintaan ini tidak dapat diproses.", 409)
        if action == "cancel" and row["status"] not in ("requested", "confirmed"):
            raise CommunityError("Janji ini tidak dapat dibatalkan.", 409)
        if action == "complete":
            if user_id != row["doctor_id"] or row["status"] != "confirmed":
                raise CommunityError("Hanya dokter yang dapat menyelesaikan janji terkonfirmasi.", 409)
            await self.require_role(user_id, "doctor")
        if action in ("confirm", "cancel", "complete"):
            slots = await self.db.get("doctor_slots", {"id": f"eq.{row['slot_id']}", "limit": 1})
            start = datetime.fromisoformat(slots[0]["starts_at"].replace("Z", "+00:00")) if slots else None
            now = datetime.now(timezone.utc)
            if action in ("confirm", "cancel") and (start is None or start - timedelta(minutes=5) <= now):
                raise CommunityError("Janji sudah memasuki waktu konsultasi.", 409)
            if action == "complete" and (start is None or now < start - timedelta(minutes=5)):
                raise CommunityError("Konsultasi hanya dapat diselesaikan setelah ruang sesi dibuka.", 409)
        if action == "confirm":
            await self.require_role(user_id, "doctor")
        if action not in ("confirm", "decline", "cancel", "complete"):
            raise CommunityError("Tindakan tidak dikenal.")
        next_status = {
            "confirm": "confirmed",
            "decline": "declined",
            "cancel": "cancelled",
            "complete": "completed",
        }[action]
        updated = await self.db.patch("consultation_appointments", {
            "id": f"eq.{appointment_id}", "status": f"eq.{row['status']}",
        }, {"status": next_status, "updated_at": datetime.now(timezone.utc).isoformat()})
        if not updated:
            raise CommunityError("Status janji sudah berubah. Muat ulang halaman.", 409)
        return updated[0]

    async def save_appointment_note(self, user_id: str, appointment_id: UUID, doctor_note: str) -> dict:
        await self.require_role(user_id, "doctor")
        row = await self.appointment(user_id, appointment_id)
        if user_id != row["doctor_id"]:
            raise CommunityError("Hanya dokter penanggung jawab yang dapat mencatat ringkasan.", 403)
        if row["status"] not in ("confirmed", "completed"):
            raise CommunityError("Catatan hanya dapat disimpan pada janji terkonfirmasi atau selesai.", 409)
        updated = await self.db.patch("consultation_appointments", {
            "id": f"eq.{appointment_id}", "doctor_id": f"eq.{user_id}",
        }, {"doctor_note": doctor_note.strip(), "updated_at": datetime.now(timezone.utc).isoformat()})
        if not updated:
            raise CommunityError("Janji tidak ditemukan.", 404)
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
