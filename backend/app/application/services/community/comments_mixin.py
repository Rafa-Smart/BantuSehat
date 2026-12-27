from __future__ import annotations

import asyncio

from datetime import datetime, timezone
from uuid import UUID

from .constants import (
    DELETED_COMMENT_PLACEHOLDER,
    MAX_COMMENT_DEPTH,
    VALID_COMMENT_SORTS,
    CommunityError,
)
from .post_hydration import media_url

def _enrich_comment(raw: dict, post: dict, names: dict, like_counts: dict[str, int],
                    viewer_liked_ids: set[str], viewer_id: str | None) -> dict:
    row = dict(raw)
    is_deleted = row.get("deleted_at") is not None
    row["viewer_is_author"] = (not is_deleted) and bool(viewer_id and row["author_id"] == viewer_id)
    if is_deleted:
        row["body"] = DELETED_COMMENT_PLACEHOLDER
        row["author"] = {"display_name": "Dihapus", "role": "patient"}
    elif post["anonymous"] and row["author_id"] == post["author_id"]:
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
    return row


def _thread_order(enriched: list[dict], safe_sort: str) -> list[dict]:
    roots = [c for c in enriched if not c.get("parent_id")]
    children = [c for c in enriched if c.get("parent_id")]
    if safe_sort == "best":
        roots.sort(key=lambda c: (-c["likes_count"], c.get("created_at", "")))
    else:
        roots.sort(key=lambda c: c.get("created_at", ""), reverse=True)
    return roots + children


class CommunityCommentsMixin:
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

    async def _comment_like_stats(self, comment_ids: list[str], viewer_id: str | None) -> tuple[dict[str, int], set[str]]:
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
        return like_counts, viewer_liked_ids

    async def list_comments(self, post_id: UUID, viewer_id: str | None = None,
                            sort: str = "best") -> list[dict]:
        self.ready()
        safe_sort = sort if sort in VALID_COMMENT_SORTS else "best"
        # Posting dan komentarnya dibaca bersamaan (bacaan saja; komentar diabaikan bila posting tak ada).
        posts, rows = await asyncio.gather(
            self.db.get("community_posts", {"id": f"eq.{post_id}", "hidden_at": "is.null", "limit": 1}),
            self.db.get("community_comments", {
                "post_id": f"eq.{post_id}", "hidden_at": "is.null", "order": "created_at.asc", "limit": 200,
            }),
        )
        if not posts:
            raise CommunityError("Posting tidak ditemukan.", 404)
        if not rows:
            return []
        owners, (like_counts, viewer_liked_ids) = await asyncio.gather(
            self.db.get("community_members", {
                "user_id": f"in.({','.join(sorted({r['author_id'] for r in rows}))})",
                "select": "user_id,display_name,role,avatar_path",
            }),
            self._comment_like_stats([r["id"] for r in rows], viewer_id),
        )
        names = {
            r["user_id"]: {
                "user_id": r["user_id"],
                "display_name": r.get("display_name"),
                "role": r.get("role"),
                "avatar_url": media_url(self.db.base_url, r["avatar_path"]) if r.get("avatar_path") else None,
            }
            for r in owners
        }
        enriched = [
            _enrich_comment(raw, posts[0], names, like_counts, viewer_liked_ids, viewer_id) for raw in rows
        ]
        return _thread_order(enriched, safe_sort)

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

