"""Scenario harness for CommunityService posts, media and comments (Task 11).

A recording CommunityStore fake logs every store call in order with full arguments (table, params,
payloads), so the goldens pin the exact order of the queries for members, likes, comments, saves,
follows and media. Responses are scripted per (method, table/function) queue; an Exception in a
queue is raised. Posts carry mixed photo + video media, legacy image paths and malformed entries.
"""

import copy
from uuid import UUID

from app.application.ports.community_store import StoreRequestError
from app.application.services.community_service import CommunityService
from task11_support import Recorder, run

BASE = "https://store.example"
PID = UUID("12345678-1234-5678-1234-567812345678")
VIEWER = "u-viewer"


def _copy_queues(queues):
    return {key: [item if isinstance(item, BaseException) else copy.deepcopy(item) for item in items]
            for key, items in (queues or {}).items()}


class FakeStore:
    def __init__(self, rec, *, gets=None, rpcs=None, patches=None, posts=None, exists=True, configured=True,
                 upload_error=None):
        self.rec = rec
        self.is_configured = configured
        self.base_url = BASE
        self.gets = _copy_queues(gets)
        self.rpcs = _copy_queues(rpcs)
        self.patches = _copy_queues(patches)
        self.posts = _copy_queues(posts)
        self.exists = exists
        self.upload_error = upload_error

    @staticmethod
    def _next(queue, key, default):
        items = queue.get(key)
        if not items:
            return copy.deepcopy(default)
        outcome = items.pop(0)
        if isinstance(outcome, BaseException):
            raise outcome
        return copy.deepcopy(outcome)

    async def get(self, table, params=None):
        self.rec.log("store", "get", table, params)
        return self._next(self.gets, table, [])

    async def post(self, table, data):
        self.rec.log("store", "post", table, data)
        return self._next(self.posts, table, [dict(data, id="new-id")])

    async def upsert(self, table, data):
        self.rec.log("store", "upsert", table, data)
        return [dict(data)]

    async def patch(self, table, params, data):
        self.rec.log("store", "patch", table, params, data)
        return self._next(self.patches, table, [dict(data, id="patched")])

    async def delete(self, table, params):
        self.rec.log("store", "delete", table, params)
        return []

    async def rpc(self, name, payload):
        self.rec.log("store", "rpc", name, payload)
        return self._next(self.rpcs, name, 0)

    async def upload_storage_object(self, bucket, path, content, content_type):
        self.rec.log("store", "upload_storage_object", bucket, path, len(content), content_type)
        if self.upload_error:
            raise self.upload_error

    async def delete_storage_objects(self, bucket, paths):
        self.rec.log("store", "delete_storage_objects", bucket, paths)

    async def create_signed_upload_url(self, bucket, path):
        self.rec.log("store", "create_signed_upload_url", bucket, path)
        return {"signed_url": f"{BASE}/signed/{path}", "token": "signed-token"}

    async def storage_object_exists(self, bucket, path):
        self.rec.log("store", "storage_object_exists", bucket, path)
        return self.exists


def svc(call, **store_kw):
    def scenario():
        rec = Recorder()
        service = CommunityService(FakeStore(rec, **store_kw))
        return run(lambda: call(service), rec)
    return scenario


# --------------------------------------------------------------------------- fixtures

POST_MIXED = {
    "id": "p-mixed", "author_id": "u-pat", "caption": "Foto & video <x>", "anonymous": False,
    "image_path": "posts/p-mixed/legacy.jpg", "created_at": "2026-12-10T10:00:00+00:00",
    "media_items": [
        {"path": "posts/p-mixed/v1.mp4", "type": "video", "mime": "video/mp4"},
        {"path": "posts/p-mixed/i1.png", "type": "image", "mime": "image/png"},
        {"path": "posts/p-mixed/legacy.jpg", "type": "image"},
        "junk", {"path": "  "}, {"type": "image"},
        {"path": "posts/p-mixed/v1.mp4", "type": "video"},
        {"path": "posts/p-mixed/v2.webm", "type": "video"},
        {"path": "posts/p-mixed/odd.gif", "type": "gif", "mime": None},
    ],
}
POST_LEGACY_FIRST = {
    "id": "p-legacy", "author_id": "u-doc", "caption": "Legacy", "anonymous": True,
    "image_path": "posts/p-legacy/old.jpg", "created_at": "2026-12-11T09:00:00Z",
    "media_items": [{"path": "posts/p-legacy/clip.mov", "type": "video", "mime": "video/quicktime"}],
}
POST_VIDEO_ONLY = {
    "id": "p-video", "author_id": "u-pat", "caption": "Video saja", "anonymous": True,
    "image_path": None, "created_at": "2026-12-11T12:00:00Z",
    "media_items": [{"path": "posts/p-video/a.mp4", "type": "video"}],
}
POST_NO_MEDIA = {
    "id": "p-plain", "author_id": "u-gone", "caption": "Tanpa media", "anonymous": False,
    "image_path": None, "media_items": [], "created_at": "not-a-date",
    "like_count": 7, "comment_count": "3",
}
POST_VIEWER = {
    "id": "p-mine", "author_id": VIEWER, "caption": "Milik saya", "anonymous": True,
    "image_path": "", "media_items": None, "created_at": "2026-12-11T16:00:00Z", "like_count": None,
}
ALL_POSTS = [POST_MIXED, POST_LEGACY_FIRST, POST_VIDEO_ONLY, POST_NO_MEDIA, POST_VIEWER]
MEMBERS = [
    {"user_id": "u-pat", "display_name": "Pasien <A>", "role": "patient", "specialty": None},
    {"user_id": "u-doc", "display_name": "dr. B", "role": "doctor", "specialty": "Kulit & Kelamin"},
    {"user_id": VIEWER, "display_name": "Saya", "role": "patient", "specialty": None},
]
LIKES = [
    {"post_id": "p-mixed", "user_id": VIEWER}, {"post_id": "p-mixed", "user_id": "x"},
    {"post_id": "p-video", "user_id": "x"}, {"post_id": "p-plain", "user_id": VIEWER},
    {"post_id": "p-legacy", "user_id": "y"}, {"post_id": "p-legacy", "user_id": "z"}, {"post_id": "p-legacy", "user_id": "w"},
]
COMMENTS = [
    {"post_id": "p-mixed", "deleted_at": None}, {"post_id": "p-mixed", "deleted_at": "2026-12-01"},
    {"post_id": "p-video", "deleted_at": None}, {"post_id": "p-video", "deleted_at": None},
    {"post_id": "p-plain", "deleted_at": None},
]
SAVES = [{"post_id": "p-video"}, {"post_id": "p-mine"}]


def hydrate_gets(posts=ALL_POSTS, comments=COMMENTS, saves=SAVES):
    return {"community_posts": [posts], "community_members": [MEMBERS], "community_likes": [LIKES],
            "community_comments": [comments], "community_saves": [saves]}


RPC_ROWS = [
    {"id": "r1", "caption": "Anonim pasien", "anonymous": True, "created_at": "2026-12-11T01:00:00Z",
     "like_count": None, "comment_count": "2", "viewer_is_author": 1, "viewer_liked": None, "viewer_saved": True,
     "author_display_name": None, "author_role": None, "author_user_id": "secret", "author_specialty": "x",
     "media_items": [{"path": "posts/r1/v.mp4", "type": "video"}], "image_path": None},
    {"id": "r2", "caption": "Anonim dokter", "anonymous": True, "created_at": "2026-12-11T02:00:00Z",
     "like_count": 4, "comment_count": 0, "author_display_name": "dr. C", "author_role": "doctor",
     "author_user_id": "u-c", "author_specialty": "Anak",
     "media_items": [{"path": "posts/r2/v.mp4", "type": "video"}, {"path": "posts/r2/i.webp", "type": "image", "mime": "image/webp"}],
     "image_path": "posts/r2/first.jpg"},
    {"id": "r3", "caption": "Biasa", "anonymous": False, "created_at": "2026-12-11T03:00:00Z",
     "author_display_name": "Budi", "author_role": "patient", "author_user_id": "u-b", "media_items": None, "image_path": None},
]

# --------------------------------------------------------------------------- feed / get


def _lp(**kw):
    return lambda s: s.list_posts(**kw)


LIST_CASES = {
    "not_configured": svc(_lp(), configured=False),
    "rpc_rows_formatted": svc(_lp(viewer_id=VIEWER, sort="hot", limit=50, offset=500, before="2026-12-11"),
                              rpcs={"community_feed": [RPC_ROWS]}),
    "rpc_empty_list": svc(_lp(), rpcs={"community_feed": [[]]}),
    "rpc_non_list_falls_back_new": svc(_lp(viewer_id=VIEWER, before="2026-12-12T00:00:00Z", limit=0, offset=-5),
                                       rpcs={"community_feed": [None]}, gets=hydrate_gets()),
    "rpc_404_falls_back_top": svc(_lp(viewer_id=VIEWER, sort="top", before="2026-12-12"),
                                  rpcs={"community_feed": [StoreRequestError("missing", 404, "PGRST202")]}, gets=hydrate_gets()),
    "rpc_400_falls_back_hot": svc(_lp(sort="hot"),
                                  rpcs={"community_feed": [StoreRequestError("bad", 400)]}, gets=hydrate_gets()),
    "rpc_500_propagates": svc(_lp(), rpcs={"community_feed": [StoreRequestError("boom", 500, "XX000")]}),
    "rpc_other_error_falls_back": svc(_lp(sort="weird", viewer_id=VIEWER),
                                      rpcs={"community_feed": [RuntimeError("net")]}, gets=hydrate_gets()),
    "search_skips_rpc": svc(_lp(search="  50%_off*" + "x" * 120, offset=7, before="b", sort="top", viewer_id=VIEWER),
                            gets=hydrate_gets()),
    "fallback_no_posts": svc(_lp(sort="hot"), rpcs={"community_feed": [None]}, gets={"community_posts": [[]]}),
    "hydrate_comments_and_saves_fail": svc(_lp(viewer_id=VIEWER), rpcs={"community_feed": [None]},
                                           gets=hydrate_gets(comments=RuntimeError("c"), saves=RuntimeError("s"))),
    "hydrate_likes_fail_propagates": svc(_lp(viewer_id=VIEWER), rpcs={"community_feed": [None]},
                                         gets=dict(hydrate_gets(), community_likes=[RuntimeError("likes down")])),
}

GET_CASES = {
    "not_found": svc(lambda s: s.get_post(PID, VIEWER)),
    "found_mixed_media": svc(lambda s: s.get_post(PID, VIEWER), gets=hydrate_gets(posts=[POST_MIXED])),
    "found_anonymous_no_viewer": svc(lambda s: s.get_post(PID), gets=hydrate_gets(posts=[POST_VIDEO_ONLY])),
    "found_viewer_is_author": svc(lambda s: s.get_post(PID, VIEWER), gets=hydrate_gets(posts=[POST_VIEWER])),
}

MEMBER_ROW = {"user_id": VIEWER, "role": "patient", "doctor_status": None}


def _member_then(gets):
    out = dict(gets)
    out["community_members"] = [[MEMBER_ROW]] + list(gets.get("community_members", []))
    return out


COLLECTION_CASES = {
    "saved_none": svc(lambda s: s.list_saved_posts(VIEWER, 0), gets=_member_then({"community_saves": [[]]})),
    "saved_ordered": svc(lambda s: s.list_saved_posts(VIEWER, 99), gets=_member_then({
        "community_saves": [[{"post_id": "p-plain"}, {"post_id": "p-missing"}, {"post_id": "p-mixed"}], [{"post_id": "p-mixed"}]],
        "community_posts": [[POST_MIXED, POST_NO_MEDIA]], "community_members": [MEMBERS], "community_likes": [LIKES],
        "community_comments": [COMMENTS]})),
    "liked_none": svc(lambda s: s.list_liked_posts(VIEWER), gets=_member_then({"community_likes": [[]]})),
    "liked_ordered": svc(lambda s: s.list_liked_posts(VIEWER, 5), gets=_member_then({
        "community_likes": [[{"post_id": "p-video"}, {"post_id": "p-gone"}, {"post_id": "p-mixed"}], LIKES],
        "community_posts": [[POST_MIXED, POST_VIDEO_ONLY]], "community_members": [MEMBERS],
        "community_comments": [COMMENTS], "community_saves": [SAVES]})),
    "followed_none": svc(lambda s: s.list_followed_posts(VIEWER), gets=_member_then({"community_follows": [[]]})),
    "followed_posts": svc(lambda s: s.list_followed_posts(VIEWER, -1), gets=_member_then({
        "community_follows": [[{"followed_id": "u-pat"}, {"followed_id": "u-doc"}, {"followed_id": "u-pat"}]],
        "community_posts": [[POST_LEGACY_FIRST, POST_VIDEO_ONLY]], "community_members": [MEMBERS],
        "community_likes": [LIKES], "community_comments": [COMMENTS], "community_saves": [SAVES]})),
    "member_posts_core": svc(lambda s: s.public_member_posts(UUID(int=7), VIEWER, 3, "2026-12-11"), gets={
        "community_members": [[{"user_id": "u-pat", "display_name": "P", "role": "patient", "bio": ""}], MEMBERS],
        "community_follows": [[{"x": 1}]], "community_posts": [[POST_MIXED]], "community_likes": [LIKES],
        "community_comments": [COMMENTS], "community_saves": [SAVES]}),
}

# --------------------------------------------------------------------------- media

OWN = {"id": str(PID), "author_id": VIEWER, "hidden_at": None, "image_path": None, "media_items": None}
OWN_LEGACY = dict(OWN, image_path="posts/legacy.jpg")
OWN_VIDEO = dict(OWN, media_items=[{"path": "posts/x/v.mp4", "type": "video", "mime": "video/mp4"}])
OWN_FULL = dict(OWN, media_items=[{"path": f"posts/x/{i}.jpg", "type": "image"} for i in range(5)])
HIDDEN = dict(OWN, hidden_at="2026-12-01")
PREFIX = f"posts/{PID}/"

UPLOAD_CASES = {
    "not_configured": svc(lambda s: s.upload_post_photo(VIEWER, PID, b"img"), configured=False),
    "not_found": svc(lambda s: s.upload_post_photo(VIEWER, PID, b"img")),
    "hidden": svc(lambda s: s.upload_post_photo(VIEWER, PID, b"img"), gets={"community_posts": [[HIDDEN]]}),
    "max_items": svc(lambda s: s.upload_post_photo(VIEWER, PID, b"img"), gets={"community_posts": [[OWN_FULL]]}),
    "first_photo_sets_image_path": svc(lambda s: s.upload_post_photo(VIEWER, PID, b"abcd"), gets={"community_posts": [[OWN]]}),
    "legacy_only_expands": svc(lambda s: s.upload_post_photo(VIEWER, PID, b"abcd"), gets={"community_posts": [[OWN_LEGACY]]}),
    "after_video": svc(lambda s: s.upload_post_photo(VIEWER, PID, b"abcd"), gets={"community_posts": [[OWN_VIDEO]]}),
    "patch_empty_cleans_up": svc(lambda s: s.upload_post_photo(VIEWER, PID, b"abcd"), gets={"community_posts": [[OWN]]},
                                 patches={"community_posts": [[]]}),
    "patch_error_cleans_up": svc(lambda s: s.upload_post_photo(VIEWER, PID, b"abcd"), gets={"community_posts": [[OWN]]},
                                 patches={"community_posts": [StoreRequestError("x", 409, "23505")]}),
    "upload_error_no_patch": svc(lambda s: s.upload_post_photo(VIEWER, PID, b"abcd"), gets={"community_posts": [[OWN]]},
                                 upload_error=RuntimeError("storage down")),
}

MB = 1024 * 1024
URL_CASES = {
    "bad_mime": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "image/gif", 10)),
    "zero_size_image": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "image/png", 0)),
    "too_big_image": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "image/jpeg", 5 * MB + 1)),
    "max_image_ok": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "image/webp", 5 * MB), gets={"community_posts": [[OWN_LEGACY]]}),
    "too_big_video": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "video/mp4", 25 * MB + 1)),
    "not_found": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "video/mp4", 10)),
    "hidden": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "video/mp4", 10), gets={"community_posts": [[HIDDEN]]}),
    "max_items": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "image/png", 10), gets={"community_posts": [[OWN_FULL]]}),
    "second_video": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "video/webm", 10), gets={"community_posts": [[OWN_VIDEO]]}),
    "image_after_video_ok": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "image/png", 10), gets={"community_posts": [[OWN_VIDEO]]}),
    "video_ok": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "video/quicktime", 25 * MB), gets={"community_posts": [[OWN]]}),
    "not_configured": svc(lambda s: s.create_media_upload_url(VIEWER, PID, "video/mp4", 10), configured=False),
}

CONFIRM_CASES = {
    "bad_mime": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "a.gif", "image/gif")),
    "bad_prefix": svc(lambda s: s.confirm_post_media(VIEWER, PID, "posts/other/a.jpg", "image/jpeg")),
    "dotdot": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "../a.jpg", "image/jpeg")),
    "not_found": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "a.jpg", "image/jpeg")),
    "hidden": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "a.jpg", "image/jpeg"), gets={"community_posts": [[HIDDEN]]}),
    "object_missing": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "a.jpg", "image/jpeg"),
                          gets={"community_posts": [[OWN]]}, exists=False),
    "max_items_deletes": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "a.jpg", "image/jpeg"),
                             gets={"community_posts": [[OWN_FULL]]}),
    "second_video_deletes": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "b.mp4", "video/mp4"),
                                gets={"community_posts": [[OWN_VIDEO]]}),
    "patch_empty_deletes": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "a.jpg", "image/jpeg"),
                               gets={"community_posts": [[OWN]]}, patches={"community_posts": [[]]}),
    "video_first_no_image_path": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "v.webm", "video/webm"),
                                     gets={"community_posts": [[OWN]]}),
    "image_first_sets_image_path": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "i.png", "image/png"),
                                       gets={"community_posts": [[OWN_VIDEO]]}),
    "image_with_legacy": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "i.png", "image/png"),
                             gets={"community_posts": [[OWN_LEGACY]]}),
    "not_configured": svc(lambda s: s.confirm_post_media(VIEWER, PID, PREFIX + "i.png", "image/png"), configured=False),
}

# --------------------------------------------------------------------------- write paths kept in posts_mixin

WRITE_CASES = {
    "create_doctor_forced_public": svc(lambda s: s.create_post("u-doc", "  Halo  ", True), gets={
        "community_members": [[{"user_id": "u-doc", "role": "doctor", "doctor_status": "approved"}]]}),
    "create_suspended_applicant": svc(lambda s: s.create_post("u-a", "x", False), gets={
        "community_members": [[{"user_id": "u-a", "role": "doctor_applicant", "doctor_status": "suspended"}]]}),
    "edit_not_found": svc(lambda s: s.edit_post(VIEWER, PID, "x")),
    "edit_ok": svc(lambda s: s.edit_post(VIEWER, PID, "  baru  "), gets={"community_posts": [[OWN]]}),
    "delete_not_found": svc(lambda s: s.delete_post(VIEWER, PID)),
    "delete_with_media": svc(lambda s: s.delete_post(VIEWER, PID), gets={"community_posts": [[POST_MIXED]]}),
    "delete_without_media": svc(lambda s: s.delete_post(VIEWER, PID), gets={"community_posts": [[OWN]]}),
    "follow_self": svc(lambda s: s.follow(str(PID), PID, True), gets={"community_members": [[MEMBER_ROW]]}),
    "follow": svc(lambda s: s.follow(VIEWER, PID, True), gets={"community_members": [[MEMBER_ROW], [MEMBER_ROW]]}),
    "unfollow": svc(lambda s: s.follow(VIEWER, PID, False), gets={"community_members": [[MEMBER_ROW], [MEMBER_ROW]]}),
    "save_missing": svc(lambda s: s.save_post(VIEWER, PID, True), gets={"community_members": [[MEMBER_ROW]]}),
    "save": svc(lambda s: s.save_post(VIEWER, PID, True), gets={"community_members": [[MEMBER_ROW]], "community_posts": [[OWN]]}),
    "unsave": svc(lambda s: s.save_post(VIEWER, PID, False), gets={"community_members": [[MEMBER_ROW]], "community_posts": [[OWN]]}),
}

# --------------------------------------------------------------------------- comments

CPOST = {"id": str(PID), "author_id": "u-op", "anonymous": True}
CROWS = [
    {"id": "c1", "author_id": "u-op", "body": "OP", "created_at": "2026-12-11T01:00:00Z", "parent_id": None, "depth": None},
    {"id": "c2", "author_id": "u-b", "body": "B", "created_at": "2026-12-11T02:00:00Z", "like_count": 9},
    {"id": "c3", "author_id": VIEWER, "body": "Reply", "created_at": "2026-12-11T03:00:00Z", "parent_id": "c1", "depth": "1",
     "edited_at": "2026-12-11T04:00:00Z"},
    {"id": "c4", "author_id": VIEWER, "body": "secret", "created_at": "2026-12-11T00:30:00Z", "deleted_at": "2026-12-11T05:00:00Z"},
    {"id": "c5", "author_id": "u-unknown", "body": "?", "created_at": "2026-12-11T02:00:00Z"},
    {"id": "c6", "author_id": "u-b", "body": "no time", "parent_id": "c2", "depth": 2},
]
COWNERS = [{"user_id": "u-op", "display_name": "OP", "role": "patient"}, {"user_id": "u-b", "display_name": "B", "role": "doctor"},
           {"user_id": VIEWER, "display_name": "Saya", "role": "patient"}]
CLIKES = [{"comment_id": "c1", "user_id": VIEWER}, {"comment_id": "c1", "user_id": "x"}, {"comment_id": "c5", "user_id": "y"},
          {"comment_id": "c3", "user_id": "z"}, {"comment_id": "c2", "user_id": VIEWER}]


def _comments(sort="best", viewer=VIEWER, post=CPOST, rows=CROWS, likes=CLIKES):
    return svc(lambda s: s.list_comments(PID, viewer, sort), gets={
        "community_posts": [[post]] if post else [[]], "community_comments": [rows],
        "community_members": [COWNERS], "community_comment_likes": [likes]})


COMMENT_CASES = {
    "not_configured": svc(lambda s: s.list_comments(PID), configured=False),
    "post_missing": _comments(post=None),
    "no_rows": _comments(rows=[]),
    "best": _comments(),
    "new": _comments(sort="new"),
    "invalid_sort_is_best": _comments(sort="top", viewer=None),
    "public_post_op_named": _comments(post=dict(CPOST, anonymous=False)),
    "likes_error_ignored": _comments(likes=RuntimeError("likes down")),
}
