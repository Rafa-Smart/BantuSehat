"""Pure assembly of community post payloads (no I/O): media URLs, counts and author masking."""

from __future__ import annotations

MEDIA_BUCKET_PATH = "/storage/v1/object/public/community-media/"


def media_url(base_url: str, path: str) -> str:
    return f"{base_url}{MEDIA_BUCKET_PATH}{path}"


def hydrate_media(base_url: str, raw_items: object, legacy_image_path: str | None) -> list[dict]:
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
            items.append({"url": media_url(base_url, path), "type": media_type, "mime": mime})
    if legacy_image_path and legacy_image_path not in seen_paths:
        items.insert(0, {"url": media_url(base_url, legacy_image_path), "type": "image", "mime": "image/jpeg"})
    return items


def extract_media_paths(post: dict) -> list[str]:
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


def _attach_media(post: dict, media_items: list[dict]) -> None:
    post["media_items"] = media_items
    first_image = next((m["url"] for m in media_items if m["type"] == "image"), None)
    if first_image:
        post["image_url"] = first_image


def format_rpc_post(base_url: str, row: dict) -> dict:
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
        avatar_path = row.get("author_avatar_path")
        post["author"]["avatar_url"] = media_url(base_url, avatar_path) if avatar_path else None
    media_items = hydrate_media(base_url, row.get("media_items"), row.get("image_path"))
    if media_items:
        _attach_media(post, media_items)
    return post


def count_likes(likes: list[dict], viewer_id: str | None) -> tuple[dict[str, int], set[str]]:
    like_counts: dict[str, int] = {}
    viewer_liked_ids: set[str] = set()
    for like in likes:
        pid = like["post_id"]
        like_counts[pid] = like_counts.get(pid, 0) + 1
        if viewer_id and like.get("user_id") == viewer_id:
            viewer_liked_ids.add(pid)
    return like_counts, viewer_liked_ids


def count_visible_comments(comments: list[dict]) -> dict[str, int]:
    comment_counts: dict[str, int] = {}
    for item in comments:
        if item.get("deleted_at") is None:
            pid = item["post_id"]
            comment_counts[pid] = comment_counts.get(pid, 0) + 1
    return comment_counts


def assemble_post(
    raw: dict,
    *,
    viewer_id: str | None,
    base_url: str,
    names: dict[str, dict],
    like_counts: dict[str, int],
    comment_counts: dict[str, int],
    viewer_liked_ids: set[str],
    viewer_saved_ids: set[str],
) -> dict:
    post = dict(raw)
    post["viewer_is_author"] = viewer_id == post["author_id"] if viewer_id else False
    author = names.get(post["author_id"], {})
    if post["anonymous"] and author.get("role") != "doctor":
        post["author"] = {"display_name": "Anggota anonim", "role": "patient"}
        post.pop("author_id", None)
    else:
        post["author"] = {key: author.get(key) for key in ("user_id", "display_name", "role", "specialty")}
        avatar_path = author.get("avatar_path")
        post["author"]["avatar_url"] = media_url(base_url, avatar_path) if avatar_path else None
    post["likes_count"] = int(post.get("like_count")) if post.get("like_count") is not None else like_counts.get(post["id"], 0)
    post["comments_count"] = int(post.get("comment_count")) if post.get("comment_count") is not None else comment_counts.get(post["id"], 0)
    post.pop("like_count", None)
    post.pop("comment_count", None)
    post["viewer_liked"] = post["id"] in viewer_liked_ids
    post["viewer_saved"] = post["id"] in viewer_saved_ids
    media_items = hydrate_media(base_url, post.get("media_items"), post.get("image_path"))
    if media_items:
        _attach_media(post, media_items)
    else:
        post.pop("media_items", None)
    post.pop("image_path", None)
    return post
