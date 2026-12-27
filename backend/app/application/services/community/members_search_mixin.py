"""Pencarian anggota berdasarkan username/nama dan penggantian username."""

from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone

from app.application.ports.community_store import StoreRequestError
from .constants import CommunityError

USERNAME_PATTERN = re.compile(r"^[a-z0-9_]{3,20}$")
USERNAME_CHANGE_INTERVAL = timedelta(days=30)
MIN_QUERY_LENGTH = 2
MAX_QUERY_LENGTH = 30
SEARCH_RESULT_LIMIT = 10
_UNSAFE_QUERY_CHARS = re.compile(r"[^\w\s]", re.UNICODE)


def normalize_query(raw: str) -> str:
    """Buang karakter yang bukan huruf/angka agar aman dipakai pada filter database."""
    cleaned = _UNSAFE_QUERY_CHARS.sub(" ", raw.strip().lstrip("@").lower())
    return " ".join(cleaned.split())[:MAX_QUERY_LENGTH]


class CommunityMembersSearchMixin:
    async def search_members(self, viewer_id: str, raw_query: str) -> list[dict]:
        """Pasien hanya menemukan dokter terverifikasi; dokter juga dapat membuka
        pasien, tetapi hanya lewat username yang diketik lengkap (anti-enumerasi)."""
        viewer = await self.member(viewer_id)
        query = normalize_query(raw_query)
        if len(query) < MIN_QUERY_LENGTH:
            raise CommunityError(f"Ketik minimal {MIN_QUERY_LENGTH} karakter untuk mencari.")
        found = await self._search_doctors(query)
        if viewer["role"] == "doctor" and USERNAME_PATTERN.match(query):
            found += await self._exact_username(query)
        results = await self._without_blocked(viewer_id, found)
        unique = {row["user_id"]: row for row in results if row["user_id"] != viewer_id}
        return [self.public_member(row) for row in list(unique.values())[:SEARCH_RESULT_LIMIT]]

    async def _search_doctors(self, query: str) -> list[dict]:
        pattern = f"{query.replace(' ', '*')}*"
        return await self.db.get("community_members", {
            "role": "eq.doctor", "doctor_status": "eq.approved",
            "or": f"(username.like.{pattern},display_name.ilike.*{query.replace(' ', '*')}*)",
            "select": "user_id,username,display_name,bio,role,specialty,doctor_status,avatar_path",
            "order": "display_name.asc", "limit": SEARCH_RESULT_LIMIT,
        })

    async def _exact_username(self, username: str) -> list[dict]:
        return await self.db.get("community_members", {
            "username": f"eq.{username}",
            "select": "user_id,username,display_name,bio,role,specialty,doctor_status,avatar_path", "limit": 1,
        })

    async def _without_blocked(self, viewer_id: str, rows: list[dict]) -> list[dict]:
        if not rows:
            return rows
        ids = ",".join(row["user_id"] for row in rows)
        blocks = await self.db.get("community_dm_blocks", {
            "or": f"(and(blocker_id.eq.{viewer_id},blocked_id.in.({ids})),"
                  f"and(blocked_id.eq.{viewer_id},blocker_id.in.({ids})))",
            "select": "blocker_id,blocked_id", "limit": 100,
        })
        hidden = {b["blocked_id"] if b["blocker_id"] == viewer_id else b["blocker_id"] for b in blocks}
        return [row for row in rows if row["user_id"] not in hidden]

    async def change_username(self, user_id: str, raw_username: str) -> dict:
        member = await self.member(user_id)
        username = raw_username.strip().lstrip("@").lower()
        if not USERNAME_PATTERN.match(username):
            raise CommunityError("Username 3-20 karakter: huruf kecil, angka, atau garis bawah.")
        if username == member.get("username"):
            return self.public_member(member)
        changed_at = member.get("username_changed_at")
        if changed_at:
            last = datetime.fromisoformat(changed_at.replace("Z", "+00:00"))
            if datetime.now(timezone.utc) - last < USERNAME_CHANGE_INTERVAL:
                raise CommunityError("Username hanya dapat diganti sekali dalam 30 hari.", 429)
        try:
            rows = await self.db.patch("community_members", {"user_id": f"eq.{user_id}"}, {
                "username": username, "username_changed_at": datetime.now(timezone.utc).isoformat(),
            })
        except StoreRequestError as exc:
            if exc.status_code in (409, 400):
                raise CommunityError("Username sudah dipakai. Coba yang lain.", 409) from exc
            raise
        return self.public_member(rows[0])
