from __future__ import annotations

import asyncio

from datetime import datetime, timezone
from uuid import UUID

from app.application.ports.community_store import StoreRequestError
from .constants import VALID_FEED_SORTS, CommunityError
from .post_hydration import (
    assemble_post,
    count_likes,
    count_visible_comments,
    format_rpc_post,
    hydrate_media,
)

POST_COLUMNS = "id,author_id,caption,anonymous,image_path,media_items,created_at"


def _sort_feed(hydrated: list[dict], safe_sort: str) -> None:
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


class CommunityPostsQueryMixin:
    """Feed, single post and saved/liked/followed collections; hydration fetches, post_hydration assembles."""

    def _format_rpc_post(self, row: dict) -> dict:
        return format_rpc_post(self.db.base_url, row)

    def _hydrate_media(self, raw_items: object, legacy_image_path: str | None) -> list[dict]:
        return hydrate_media(self.db.base_url, raw_items, legacy_image_path)

    async def _comment_counts(self, joined_ids: str) -> dict[str, int]:
        try:
            comments = await self.db.get("community_comments", {
                "post_id": f"in.({joined_ids})", "hidden_at": "is.null",
                "select": "post_id,deleted_at", "limit": 1000,
            })
            return count_visible_comments(comments)
        except Exception:
            return {}

    async def _viewer_saved_ids(self, viewer_id: str | None, joined_ids: str) -> set[str]:
        if not viewer_id:
            return set()
        try:
            saves = await self.db.get("community_saves", {
                "user_id": f"eq.{viewer_id}",
                "post_id": f"in.({joined_ids})",
                "select": "post_id", "limit": 100,
            })
            return {s["post_id"] for s in saves}
        except Exception:
            return set()

    async def _hydrate_posts(self, posts: list[dict], viewer_id: str | None) -> list[dict]:
        if not posts:
            return []
        ids = sorted({row["author_id"] for row in posts})
        joined_ids = ",".join(row["id"] for row in posts)
        # Empat bacaan independen: satu putaran ke database, bukan empat berurutan.
        people, likes, comment_counts, viewer_saved_ids = await asyncio.gather(
            self.db.get("community_members", {
                "user_id": f"in.({','.join(ids)})", "select": "user_id,display_name,role,specialty,avatar_path",
            }),
            self.db.get("community_likes", {
                "post_id": f"in.({joined_ids})", "select": "post_id,user_id", "limit": 1000,
            }),
            self._comment_counts(joined_ids),
            self._viewer_saved_ids(viewer_id, joined_ids),
        )
        names = {row["user_id"]: row for row in people}
        like_counts, viewer_liked_ids = count_likes(likes, viewer_id)
        return [
            assemble_post(
                raw, viewer_id=viewer_id, base_url=self.db.base_url, names=names,
                like_counts=like_counts, comment_counts=comment_counts,
                viewer_liked_ids=viewer_liked_ids, viewer_saved_ids=viewer_saved_ids,
            )
            for raw in posts
        ]

    async def _feed_rpc(self, viewer_id: str | None, safe_sort: str, safe_limit: int,
                        safe_offset: int, before: str | None) -> list[dict] | None:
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
        except StoreRequestError as exc:
            if exc.status_code not in (400, 404):
                raise
        except Exception:
            pass
        return None

    async def list_posts(self, limit: int = 20, before: str | None = None,
                         viewer_id: str | None = None, sort: str = "new",
                         offset: int = 0, search: str = "") -> list[dict]:
        self.ready()
        safe_sort = sort if sort in VALID_FEED_SORTS else "new"
        safe_limit = min(max(limit, 1), 30)
        safe_offset = min(max(offset, 0), 100)
        safe_search = search.strip().replace("%", "").replace("_", "").replace("*", "")[:100]
        if not safe_search:
            formatted = await self._feed_rpc(viewer_id, safe_sort, safe_limit, safe_offset, before)
            if formatted is not None:
                return formatted

        params = {"select": POST_COLUMNS, "hidden_at": "is.null",
                  "order": "created_at.desc", "limit": safe_limit}
        if safe_search:
            params["caption"] = f"ilike.*{safe_search}*"
            params["offset"] = safe_offset
        if before and safe_sort == "new":
            params["created_at"] = f"lt.{before}"
        posts = await self.db.get("community_posts", params)
        hydrated = await self._hydrate_posts(posts, viewer_id)
        _sort_feed(hydrated, safe_sort)
        return hydrated

    async def get_post(self, post_id: UUID, viewer_id: str | None = None) -> dict:
        self.ready()
        rows = await self.db.get("community_posts", {
            "id": f"eq.{post_id}",
            "hidden_at": "is.null",
            "select": POST_COLUMNS,
            "limit": 1,
        })
        if not rows:
            raise CommunityError("Posting tidak ditemukan.", 404)
        hydrated = await self._hydrate_posts(rows, viewer_id)
        return hydrated[0]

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
            "select": POST_COLUMNS,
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
            "select": POST_COLUMNS, "limit": safe_limit,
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
            "select": POST_COLUMNS,
            "order": "created_at.desc", "limit": safe_limit,
        })
        return await self._hydrate_posts(posts, user_id)
