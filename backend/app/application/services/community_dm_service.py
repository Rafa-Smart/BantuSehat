"""Private one-to-one community messages. The caller identity is supplied by auth dependencies."""

import asyncio
from typing import Any
from uuid import UUID

from app.application.ports.community_store import CommunityStore, StoreRequestError
from app.application.services.community.chat_policy import CHAT_DENIED_MESSAGE
from app.application.services.community_service import CommunityError, CommunityService


class CommunityDmService:
    def __init__(self, db: CommunityStore):
        self.db = db
        self.community = CommunityService(db)

    async def _rpc(self, name: str, payload: dict) -> Any:
        try:
            return await self.db.rpc(name, payload)
        except StoreRequestError as exc:
            if exc.code in ("P0001", "22023"):
                raise CommunityError("Percakapan tidak tersedia untuk tindakan ini.", 403) from exc
            raise

    async def _ensure_chat_allowed(self, actor: str, other: str) -> None:
        if not await self.community.chat_allowed(actor, other):
            raise CommunityError(CHAT_DENIED_MESSAGE, 403)

    async def _thread(self, actor: str, thread_id: UUID) -> dict:
        self.community.ready()
        rows = await self.db.get("community_dm_threads", {"id": f"eq.{thread_id}", "limit": 1})
        if not rows or actor not in (rows[0]["member_low"], rows[0]["member_high"]):
            raise CommunityError("Percakapan tidak ditemukan.", 404)
        return rows[0]

    async def _blocked(self, first: str, second: str) -> tuple[bool, bool]:
        mine = await self.db.get("community_dm_blocks", {
            "blocker_id": f"eq.{first}", "blocked_id": f"eq.{second}", "limit": 1,
        })
        theirs = await self.db.get("community_dm_blocks", {
            "blocker_id": f"eq.{second}", "blocked_id": f"eq.{first}", "limit": 1,
        })
        return bool(mine), bool(theirs)

    async def _present_thread(self, actor: str, row: dict, people: dict[str, dict] | None = None,
                              blocks: set[tuple[str, str]] | None = None) -> dict:
        peer_id = row["member_high"] if row["member_low"] == actor else row["member_low"]
        peer = people.get(peer_id) if people else None
        if peer is None:
            members = await self.db.get("community_members", {"user_id": f"eq.{peer_id}", "limit": 1})
            peer = members[0] if members else {"user_id": peer_id, "display_name": "Anggota"}
        if blocks is None:
            blocked_by_me, blocked_by_peer = await self._blocked(actor, peer_id)
        else:
            blocked_by_me = (actor, peer_id) in blocks
            blocked_by_peer = (peer_id, actor) in blocks
        return {
            "id": row["id"], "peer": self.community.public_member(peer),
            "status": row["status"], "requested_by_me": row["requested_by"] == actor,
            "last_message_at": row.get("last_message_at"),
            "last_message_preview": row.get("last_message_preview") or "",
            "last_message_sender_id": row.get("last_message_sender_id"),
            "unread_count": row["unread_low"] if row["member_low"] == actor else row["unread_high"],
            "blocked_by_me": blocked_by_me, "blocked_by_peer": blocked_by_peer,
        }

    async def list_threads(self, actor: str, limit: int = 50, offset: int = 0) -> list[dict]:
        # Profil pelaku dan daftar thread dibaca bersamaan; lalu profil lawan bicara + blokir bersamaan.
        _, rows = await asyncio.gather(
            self.community.member(actor),
            self.db.get("community_dm_threads", {
                "or": f"(member_low.eq.{actor},member_high.eq.{actor})",
                "status": "neq.declined",
                "order": "last_message_at.desc.nullslast", "limit": min(max(limit, 1), 50),
                "offset": min(max(offset, 0), 500),
            }),
        )
        if not rows:
            return []
        ids = sorted({row["member_high"] if row["member_low"] == actor else row["member_low"] for row in rows})
        people_rows, block_rows = await asyncio.gather(
            self.db.get("community_members", {
                "user_id": f"in.({','.join(ids)})", "select": "user_id,display_name,bio,role,specialty,doctor_status",
            }),
            self.db.get("community_dm_blocks", {
                "or": f"(blocker_id.eq.{actor},blocked_id.eq.{actor})",
                "select": "blocker_id,blocked_id", "limit": 1000,
            }),
        )
        people = {person["user_id"]: person for person in people_rows}
        blocks = {(item["blocker_id"], item["blocked_id"]) for item in block_rows}
        return [await self._present_thread(actor, row, people, blocks) for row in rows]

    async def get_thread(self, actor: str, thread_id: UUID) -> dict:
        return await self._present_thread(actor, await self._thread(actor, thread_id))

    async def find_with(self, actor: str, other: UUID) -> dict | None:
        await self.community.member(actor)
        if actor == str(other):
            return None
        pair = sorted((actor, str(other)))
        rows = await self.db.get("community_dm_threads", {
            "member_low": f"eq.{pair[0]}", "member_high": f"eq.{pair[1]}", "limit": 1,
        })
        if not rows or (rows[0]["status"] == "declined" and rows[0]["requested_by"] != actor):
            return None
        return await self._present_thread(actor, rows[0])

    async def list_messages(self, actor: str, thread_id: UUID,
                            before: str | None = None, limit: int = 50) -> list[dict]:
        await self._thread(actor, thread_id)
        params = {
            "thread_id": f"eq.{thread_id}",
            "select": "id,thread_id,sender_id,body,created_at,read_at",
            "order": "created_at.desc", "limit": min(max(limit, 1), 50),
        }
        if before:
            params["created_at"] = f"lt.{before}"
        return list(reversed(await self.db.get("community_dm_messages", params)))

    async def wait_for_update(self, actor: str, thread_id: UUID, after: str | None,
                              own_unread: int, wait_seconds: float = 8.0) -> dict:
        """Long-poll: balas segera saat ada pesan baru atau status baca pesan kita berubah.

        `after` = created_at pesan terbaru yang klien punya; `own_unread` = jumlah pesan kita yang
        belum dibaca lawan menurut klien. Tanpa perubahan, balas kosong setelah `wait_seconds`.
        """
        await self._thread(actor, thread_id)
        loop = asyncio.get_running_loop()
        deadline = loop.time() + min(max(wait_seconds, 0.0), 20.0)
        while True:
            params = {
                "thread_id": f"eq.{thread_id}",
                "select": "id,thread_id,sender_id,body,created_at,read_at",
                "order": "created_at.desc", "limit": 50,
            }
            rows = list(reversed(await self.db.get("community_dm_messages", params)))
            newest = rows[-1]["created_at"] if rows else None
            unread_now = sum(1 for m in rows if m["sender_id"] == actor and not m.get("read_at"))
            changed = (newest or "") > (after or "") or unread_now != own_unread
            if changed or loop.time() >= deadline:
                thread = await self.get_thread(actor, thread_id)
                return {"changed": changed, "messages": rows if changed else [], "thread": thread}
            await asyncio.sleep(1.0)

    async def start(self, actor: str, other: UUID, body: str, nonce: UUID) -> dict:
        await self.community.member(actor)
        if actor == str(other):
            raise CommunityError("Tidak dapat mengirim pesan ke akun sendiri.", 400)
        await self.community.public_profile(other)
        mine, theirs = await self._blocked(actor, str(other))
        if mine or theirs:
            raise CommunityError("Percakapan tidak tersedia.", 403)
        await self._ensure_chat_allowed(actor, str(other))
        await self.community.limit(actor, "dm_start", 12)
        thread_id = await self._rpc("community_dm_start", {
            "p_actor": actor, "p_other": str(other), "p_body": body.strip(), "p_nonce": str(nonce),
        })
        thread = await self.get_thread(actor, UUID(str(thread_id)))
        if thread["status"] == "pending" and await self.community.is_doctor_pair(actor, str(other)):
            # Janji yang disetujui dokter adalah persetujuan chat; tidak perlu persetujuan kedua.
            await self._rpc("community_dm_decide", {
                "p_actor": str(other), "p_thread": str(thread_id), "p_accept": True,
            })
            thread = await self.get_thread(actor, UUID(str(thread_id)))
        return thread

    async def send(self, actor: str, thread_id: UUID, body: str, nonce: UUID) -> dict:
        row = await self._thread(actor, thread_id)
        if row["status"] == "pending" and row.get("last_message_at") and row["requested_by"] == actor:
            existing = await self.db.get("community_dm_messages", {
                "thread_id": f"eq.{thread_id}", "sender_id": f"eq.{actor}",
                "client_nonce": f"eq.{nonce}", "limit": 1,
            })
            if existing:
                return existing[0]
        peer = row["member_high"] if row["member_low"] == actor else row["member_low"]
        mine, theirs = await self._blocked(actor, peer)
        if mine or theirs or row["status"] == "declined" or (row["status"] == "pending" and (row["requested_by"] != actor or row.get("last_message_at"))):
            raise CommunityError("Percakapan tidak tersedia untuk mengirim pesan.", 403)
        await self._ensure_chat_allowed(actor, peer)
        await self.community.limit(actor, "dm_send", 120)
        return await self._rpc("community_dm_send", {
            "p_actor": actor, "p_thread": str(thread_id), "p_body": body.strip(), "p_nonce": str(nonce),
        })

    async def decide(self, actor: str, thread_id: UUID, accept: bool) -> dict:
        row = await self._thread(actor, thread_id)
        if row["requested_by"] == actor:
            raise CommunityError("Hanya penerima yang dapat merespons permintaan chat.", 403)
        await self._rpc("community_dm_decide", {
            "p_actor": actor, "p_thread": str(thread_id), "p_accept": accept,
        })
        return await self.get_thread(actor, thread_id)

    async def mark_read(self, actor: str, thread_id: UUID) -> None:
        await self._thread(actor, thread_id)
        await self._rpc("community_dm_mark_read", {"p_actor": actor, "p_thread": str(thread_id)})

    async def set_block(self, actor: str, other: UUID, blocked: bool) -> None:
        await self.community.member(actor)
        if actor == str(other):
            raise CommunityError("Tidak dapat memblokir akun sendiri.", 400)
        await self.community.public_profile(other)
        if blocked:
            await self.db.upsert("community_dm_blocks", {"blocker_id": actor, "blocked_id": str(other)})
        else:
            await self.db.delete("community_dm_blocks", {
                "blocker_id": f"eq.{actor}", "blocked_id": f"eq.{other}",
            })
