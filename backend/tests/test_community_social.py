"""Tests for community social v2 features (like toggle, save, threaded comments, sort)."""

import unittest
from uuid import UUID, uuid4

from app.application.services.community_service import (
    COMMUNITY_RATE_LIMIT_ACTIONS,
    CommunityError,
    CommunityService,
    DELETED_COMMENT_PLACEHOLDER,
)


class FakeSocialStore:
    is_configured = True
    base_url = "https://project.supabase.co"

    def __init__(self):
        self.tables: dict[str, list[dict]] = {
            "community_members": [],
            "community_posts": [],
            "community_comments": [],
            "community_likes": [],
            "community_saves": [],
            "community_comment_likes": [],
            "community_comment_reports": [],
            "community_reports": [],
            "community_follows": [],
        }
        self.actions_called: list[str] = []

    def _match(self, row: dict, params: dict) -> bool:
        for key, value in params.items():
            if key in ("select", "order", "limit", "offset"):
                continue
            if value == "is.null":
                if row.get(key) is not None:
                    return False
            elif isinstance(value, str) and value.startswith("eq."):
                if str(row.get(key)) != value[3:]:
                    return False
            elif isinstance(value, str) and value.startswith("in.(") and value.endswith(")"):
                items = set(value[4:-1].split(","))
                if str(row.get(key)) not in items:
                    return False
        return True

    async def get(self, table: str, params=None):
        rows = [dict(r) for r in self.tables.get(table, []) if self._match(r, params or {})]
        limit = (params or {}).get("limit")
        return rows[:limit] if isinstance(limit, int) else rows

    async def post(self, table: str, data: dict):
        row = dict(data)
        row.setdefault("id", str(uuid4()))
        row.setdefault("created_at", "2026-12-01T08:00:00+00:00")
        row.setdefault("hidden_at", None)
        if table == "community_comments":
            row.setdefault("parent_id", None)
            row.setdefault("depth", 0)
            row.setdefault("edited_at", None)
            row.setdefault("deleted_at", None)
        self.tables.setdefault(table, []).append(row)
        return [dict(row)]

    async def upsert(self, table: str, data: dict):
        rows = self.tables.setdefault(table, [])
        if table == "community_members":
            for r in rows:
                if r.get("user_id") == data.get("user_id"):
                    return [dict(r)]
            row = {"role": "patient", "doctor_status": "none", "bio": "", "specialty": "", **data}
            rows.append(row)
            return [dict(row)]
        if table in ("community_likes", "community_saves"):
            for r in rows:
                if r.get("post_id") == data.get("post_id") and r.get("user_id") == data.get("user_id"):
                    return [dict(r)]
        if table == "community_comment_likes":
            for r in rows:
                if r.get("comment_id") == data.get("comment_id") and r.get("user_id") == data.get("user_id"):
                    return [dict(r)]
        row = {"created_at": "2026-12-01T08:00:00+00:00", **data}
        rows.append(row)
        return [dict(row)]

    async def patch(self, table: str, params: dict, data: dict):
        updated = []
        for r in self.tables.get(table, []):
            if self._match(r, params):
                r.update(data)
                updated.append(dict(r))
        return updated

    async def delete(self, table: str, params: dict):
        kept = []
        removed = []
        for r in self.tables.get(table, []):
            if self._match(r, params):
                removed.append(r)
            else:
                kept.append(r)
        self.tables[table] = kept
        return removed

    async def rpc(self, function_name: str, payload: dict):
        if function_name == "consume_community_action_limit":
            action = payload["p_action"]
            assert action in COMMUNITY_RATE_LIMIT_ACTIONS
            self.actions_called.append(action)
            return 0
        # Return None for community_feed so fallback hydration path is tested directly
        return None

    async def upload_storage_object(self, *args, **kwargs):
        return None

    async def delete_storage_objects(self, *args, **kwargs):
        return None

    async def download_storage_object(self, *args, **kwargs):
        return b""


class CommunitySocialTests(unittest.IsolatedAsyncioTestCase):
    async def test_like_idempotent_and_unlike_updates_viewer_liked(self):
        db = FakeSocialStore()
        svc = CommunityService(db)
        author = str(uuid4())
        viewer = str(uuid4())
        post = await svc.create_post(author, "Tips minum air cukup", False)
        post_id = uuid4() if not post.get("id") else post["id"]

        from uuid import UUID
        pid = UUID(post_id)

        await svc.like(viewer, pid, True)
        await svc.like(viewer, pid, True)  # idempotent
        feed = await svc.list_posts(viewer_id=viewer)
        self.assertEqual(feed[0]["likes_count"], 1)
        self.assertTrue(feed[0]["viewer_liked"])

        await svc.like(viewer, pid, False)
        feed_after = await svc.list_posts(viewer_id=viewer)
        self.assertEqual(feed_after[0]["likes_count"], 0)
        self.assertFalse(feed_after[0]["viewer_liked"])

    async def test_save_and_list_saved_posts(self):
        db = FakeSocialStore()
        svc = CommunityService(db)
        author = str(uuid4())
        viewer = str(uuid4())
        post = await svc.create_post(author, "Artikel hipertensi", False)
        from uuid import UUID
        pid = UUID(post["id"])

        await svc.save_post(viewer, pid, True)
        feed = await svc.list_posts(viewer_id=viewer)
        self.assertTrue(feed[0]["viewer_saved"])

        saved = await svc.list_saved_posts(viewer)
        self.assertEqual(len(saved), 1)
        self.assertEqual(saved[0]["id"], post["id"])
        self.assertTrue(saved[0]["viewer_saved"])

        await svc.save_post(viewer, pid, False)
        self.assertEqual(await svc.list_saved_posts(viewer), [])

    async def test_liked_and_followed_feeds_use_full_post_tables(self):
        db = FakeSocialStore()
        svc = CommunityService(db)
        doctor = str(uuid4())
        other = str(uuid4())
        viewer = str(uuid4())
        doctor_post = await svc.create_post(doctor, "Cerita dari dokter", False)
        other_post = await svc.create_post(other, "Cerita anggota lain", False)
        await svc.like(viewer, UUID(other_post["id"]), True)
        await svc.follow(viewer, UUID(doctor), True)

        liked = await svc.list_liked_posts(viewer)
        followed = await svc.list_followed_posts(viewer)
        self.assertEqual([post["id"] for post in liked], [other_post["id"]])
        self.assertEqual([post["id"] for post in followed], [doctor_post["id"]])

        db.tables["community_posts"][0]["hidden_at"] = "2026-12-01T09:00:00+00:00"
        self.assertEqual(await svc.list_followed_posts(viewer), [])

    async def test_threaded_comments_depth_clamping_edit_soft_delete_and_like(self):
        db = FakeSocialStore()
        svc = CommunityService(db)
        author = str(uuid4())
        other = str(uuid4())
        post = await svc.create_post(author, "Diskusi olahraga pagi", True)
        from uuid import UUID
        pid = UUID(post["id"])

        c0 = await svc.add_comment(author, pid, "Komentar root")
        c1 = await svc.add_comment(other, pid, "Balasan 1", parent_id=UUID(c0["id"]))
        c2 = await svc.add_comment(author, pid, "Balasan 2", parent_id=UUID(c1["id"]))
        c3 = await svc.add_comment(other, pid, "Balasan 3", parent_id=UUID(c2["id"]))
        c4 = await svc.add_comment(author, pid, "Balasan 4 clamped", parent_id=UUID(c3["id"]))

        self.assertEqual(c1["depth"], 1)
        self.assertEqual(c2["depth"], 2)
        self.assertEqual(c3["depth"], 3)
        self.assertEqual(c4["depth"], 3)
        self.assertEqual(c4["parent_id"], c2["id"])

        # Edit and like comment
        edited = await svc.edit_comment(other, UUID(c1["id"]), "Balasan 1 revisi")
        self.assertEqual(edited["body"], "Balasan 1 revisi")
        self.assertIsNotNone(edited["edited_at"])

        await svc.like_comment(author, UUID(c1["id"]), True)
        await svc.report_comment(author, UUID(c1["id"]), "Komentar tidak relevan")
        with self.assertRaises(CommunityError) as dup_ctx:
            await svc.report_comment(author, UUID(c1["id"]), "Duplikat laporan")
        self.assertEqual(dup_ctx.exception.status_code, 409)

        # Soft-delete root keeps replies intact & masks body
        await svc.delete_comment(author, UUID(c0["id"]))
        comments = await svc.list_comments(pid, viewer_id=author, sort="best")
        self.assertEqual(len(comments), 5)
        root = next(c for c in comments if c["id"] == c0["id"])
        self.assertEqual(root["body"], DELETED_COMMENT_PLACEHOLDER)
        self.assertIsNotNone(root["deleted_at"])
        self.assertFalse(root["viewer_is_author"])

        reply1 = next(c for c in comments if c["id"] == c1["id"])
        self.assertEqual(reply1["likes_count"], 1)
        self.assertTrue(reply1["viewer_liked"])

    async def test_hidden_post_rejects_like_save_comment_and_detail(self):
        db = FakeSocialStore()
        svc = CommunityService(db)
        author = str(uuid4())
        post = await svc.create_post(author, "Post tersembunyi", False)
        db.tables["community_posts"][0]["hidden_at"] = "2026-12-01T09:00:00+00:00"
        from uuid import UUID
        pid = UUID(post["id"])

        for coro in (
            svc.get_post(pid),
            svc.like(author, pid, True),
            svc.save_post(author, pid, True),
            svc.add_comment(author, pid, "Halo"),
        ):
            with self.assertRaises(CommunityError) as ctx:
                await coro
            self.assertEqual(ctx.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
