"""Pencarian anggota berdasarkan username/nama dan penggantian username."""

from __future__ import annotations

import re
from datetime import datetime, timezone

from app.application.ports.community_store import StoreRequestError
from .constants import CommunityError

USERNAME_PATTERN = re.compile(r"^[a-z0-9_]{3,20}$")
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
        """Semua anggota (dokter maupun pasien) bisa ditemukan lewat nama atau username;
        pelamar dokter yang belum disetujui disembunyikan dari pencarian."""
        query = normalize_query(raw_query)
        if len(query) < MIN_QUERY_LENGTH:
            raise CommunityError(f"Ketik minimal {MIN_QUERY_LENGTH} karakter untuk mencari.")
        found = await self._search_members(query)
        results = await self._without_blocked(viewer_id, found)
        unique = {row["user_id"]: row for row in results if row["user_id"] != viewer_id}
        return [self.public_member(row) for row in list(unique.values())[:SEARCH_RESULT_LIMIT]]

    async def _search_members(self, query: str) -> list[dict]:
        pattern = f"{query.replace(' ', '*')}*"
        return await self.db.get("community_members", {
            "role": "neq.doctor_applicant",
            "or": f"(username.like.{pattern},display_name.ilike.*{query.replace(' ', '*')}*)",
            "select": "user_id,username,display_name,bio,role,specialty,doctor_status,avatar_path",
            "order": "display_name.asc", "limit": SEARCH_RESULT_LIMIT,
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
        try:
            rows = await self.db.patch("community_members", {"user_id": f"eq.{user_id}"}, {
                "username": username, "username_changed_at": datetime.now(timezone.utc).isoformat(),
            })
        except StoreRequestError as exc:
            if exc.status_code in (409, 400):
                raise CommunityError("Username sudah dipakai. Coba yang lain.", 409) from exc
            raise
        return self.public_member(rows[0])
