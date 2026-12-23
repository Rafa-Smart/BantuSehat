"""Verifikasi nomor HP lewat Telegram Share Contact."""

import pytest

from app.application.use_cases.telegram.telegram_contact_verification import (
    canonical_id_phone,
    verify_shared_contact,
)


class _Repo:
    def __init__(self, profile=None, taken=False):
        self.profile = profile
        self.taken = taken
        self.updates = []

    async def get_profile_by_chat(self, chat_id):
        return self.profile

    async def update_profile(self, user_id, fields):
        if self.taken:
            raise RuntimeError("duplicate key value violates unique constraint")
        self.updates.append((user_id, fields))
        return {"id": user_id, **fields}


class _Bot:
    def __init__(self):
        self.sent = []

    async def send_message(self, chat_id, text, **_):
        self.sent.append((chat_id, text))
        return {"ok": True}


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("08123456789", "628123456789"),
        ("+62 812-3456-789", "628123456789"),
        ("628123456789", "628123456789"),
        ("12345", None),
        ("+1 415 555 0100", None),
        ("", None),
    ],
)
def test_canonical_id_phone(raw, expected):
    assert canonical_id_phone(raw) == expected


@pytest.mark.asyncio
async def test_own_contact_verifies_phone_for_linked_profile():
    repo = _Repo(profile={"id": "user-1"})
    bot = _Bot()
    res = await verify_shared_contact(
        repo=repo, bot=bot, chat_id=555, sender_id=42,
        contact={"user_id": 42, "phone_number": "+62 812-3456-789"},
    )
    assert res == {"ok": True, "user_id": "user-1"}
    user_id, fields = repo.updates[0]
    assert user_id == "user-1"
    assert fields["telegram_verified_phone"] == "628123456789"
    assert fields["phone_number"] == "08123456789"
    assert bot.sent and bot.sent[0][0] == 555


@pytest.mark.asyncio
async def test_forwarded_contact_of_someone_else_is_rejected():
    repo = _Repo(profile={"id": "user-1"})
    bot = _Bot()
    res = await verify_shared_contact(
        repo=repo, bot=bot, chat_id=555, sender_id=42,
        contact={"user_id": 99, "phone_number": "08123456789"},
    )
    assert res["reason"] == "not_own_contact"
    assert repo.updates == []


@pytest.mark.asyncio
async def test_contact_without_user_id_is_rejected():
    repo = _Repo(profile={"id": "user-1"})
    res = await verify_shared_contact(
        repo=repo, bot=_Bot(), chat_id=555, sender_id=42,
        contact={"phone_number": "08123456789"},
    )
    assert res["reason"] == "not_own_contact"
    assert repo.updates == []


@pytest.mark.asyncio
async def test_unlinked_chat_is_rejected():
    repo = _Repo(profile=None)
    res = await verify_shared_contact(
        repo=repo, bot=_Bot(), chat_id=555, sender_id=42,
        contact={"user_id": 42, "phone_number": "08123456789"},
    )
    assert res["reason"] == "not_linked"
    assert repo.updates == []


@pytest.mark.asyncio
async def test_invalid_phone_is_rejected():
    repo = _Repo(profile={"id": "user-1"})
    res = await verify_shared_contact(
        repo=repo, bot=_Bot(), chat_id=555, sender_id=42,
        contact={"user_id": 42, "phone_number": "12345"},
    )
    assert res["reason"] == "invalid_phone"
    assert repo.updates == []


@pytest.mark.asyncio
async def test_phone_already_verified_by_other_account_is_rejected():
    repo = _Repo(profile={"id": "user-1"}, taken=True)
    bot = _Bot()
    res = await verify_shared_contact(
        repo=repo, bot=bot, chat_id=555, sender_id=42,
        contact={"user_id": 42, "phone_number": "08123456789"},
    )
    assert res["reason"] == "phone_taken"
    assert "akun BantuSehat lain" in bot.sent[0][1]
