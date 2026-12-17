import hashlib
import unittest
from datetime import datetime, timedelta, timezone

from app.application.use_cases.manage_telegram_notifications import ManageTelegramNotificationsUseCase
from app.domain.services.telegram_link_token_policy import TOKEN_TTL_SECONDS, hash_token, new_token


class _Store:
    def __init__(self):
        self.rows = {}

    async def create(self, token_hash, user_id, expires_at):
        self.rows[token_hash] = {"user_id": user_id, "expires_at": expires_at, "used_at": None}

    async def consume(self, token_hash, now):
        row = self.rows.get(token_hash)
        if not row or row["used_at"] or row["expires_at"] <= now:
            return None
        row["used_at"] = now
        return row["user_id"]


class _Repo:
    def __init__(self):
        self.profiles = {}

    async def get_profile(self, uid): return self.profiles.get(uid)
    async def update_profile(self, uid, fields):
        self.profiles.setdefault(uid, {"id": uid}).update(fields)
        return self.profiles[uid]
    async def get_profile_by_chat(self, chat_id):
        return next((p for p in self.profiles.values() if p.get("telegram_chat_id") == chat_id), None)


class _Bot:
    is_configured = True

    def __init__(self):
        self.sent = []

    async def send_message(self, chat_id, text, **_):
        self.sent.append((chat_id, text))
        return {"ok": True}

    async def get_identity(self):
        return {"ok": True, "username": "BantuSehatBot"}


def _case():
    store, repo, bot = _Store(), _Repo(), _Bot()
    use_case = ManageTelegramNotificationsUseCase(
        repo=repo, bot_client=bot, bot_token="t", bot_username="BantuSehatBot",
        public_web_url="https://x.test", link_token_store=store,
    )
    return use_case, store, repo, bot


class TelegramLinkTokenTests(unittest.IsolatedAsyncioTestCase):
    async def test_create_returns_deep_links_and_ttl(self):
        use_case, _, _, _ = _case()
        res = await use_case.create_link_token("u1")
        self.assertTrue(res["deep_link"].startswith("https://t.me/BantuSehatBot?start=link_"))
        self.assertTrue(res["app_link"].startswith("tg://resolve?domain=BantuSehatBot&start=link_"))
        self.assertEqual(res["expires_in"], TOKEN_TTL_SECONDS)

    async def test_only_hash_is_stored(self):
        use_case, store, _, _ = _case()
        res = await use_case.create_link_token("u1")
        raw = res["deep_link"].split("start=link_")[1]
        self.assertNotIn(raw, store.rows)
        self.assertIn(hashlib.sha256(raw.encode()).hexdigest(), store.rows)

    async def test_bind_sets_chat_id_and_enables_notifications(self):
        use_case, _, repo, bot = _case()
        raw = (await use_case.create_link_token("u1"))["deep_link"].split("start=link_")[1]
        res = await use_case.bind_link_start_command(f"link_{raw}", 555, "budi", "Budi")
        self.assertTrue(res["ok"])
        self.assertEqual(repo.profiles["u1"]["telegram_chat_id"], 555)
        self.assertTrue(repo.profiles["u1"]["telegram_notifications_enabled"])
        self.assertEqual(bot.sent[-1][0], 555)

    async def test_token_is_single_use(self):
        use_case, _, _, bot = _case()
        raw = (await use_case.create_link_token("u1"))["deep_link"].split("start=link_")[1]
        await use_case.bind_link_start_command(f"link_{raw}", 555, None, None)
        again = await use_case.bind_link_start_command(f"link_{raw}", 556, None, None)
        self.assertFalse(again["ok"])
        self.assertEqual(again["reason"], "invalid_or_expired")
        self.assertEqual(bot.sent[-1][0], 556)

    async def test_expired_token_rejected(self):
        use_case, store, _, _ = _case()
        raw, token_hash = new_token()
        past = (datetime.now(timezone.utc) - timedelta(seconds=1)).isoformat()
        await store.create(token_hash, "u1", past)
        res = await use_case.bind_link_start_command(f"link_{raw}", 555, None, None)
        self.assertEqual(res["reason"], "invalid_or_expired")

    async def test_chat_already_linked_to_other_user_is_refused(self):
        use_case, _, repo, _ = _case()
        repo.profiles["other"] = {"id": "other", "telegram_chat_id": 555}
        raw = (await use_case.create_link_token("u1"))["deep_link"].split("start=link_")[1]
        res = await use_case.bind_link_start_command(f"link_{raw}", 555, None, None)
        self.assertFalse(res["ok"])
        self.assertEqual(res["reason"], "chat_already_linked")
        self.assertNotIn("telegram_chat_id", repo.profiles.get("u1", {}))

    async def test_start_without_token_is_ignored(self):
        use_case, _, _, bot = _case()
        for arg in ("", "link_", "link_%%%", "sos_abc"):
            res = await use_case.bind_link_start_command(arg, 555, None, None)
            self.assertFalse(res["ok"])
        self.assertEqual(bot.sent[-1][0], 555)

    def test_tokens_are_random_and_hash_matches(self):
        (a, ha), (b, hb) = new_token(), new_token()
        self.assertNotEqual(a, b)
        self.assertEqual(ha, hash_token(a))
        self.assertGreaterEqual(len(a), 40)


class TelegramWebhookLinkBranchTests(unittest.TestCase):
    def _client(self, use_case):
        from fastapi import FastAPI
        from fastapi.testclient import TestClient
        from app.presentation.api.v1.routers import telegram_router as module
        from app.presentation.dependencies import get_telegram_notifications_use_case

        app = FastAPI()
        app.include_router(module.router)
        app.dependency_overrides[get_telegram_notifications_use_case] = lambda: use_case
        return TestClient(app), module

    def test_webhook_link_branch_requires_secret_header(self):
        from unittest.mock import patch

        use_case, _, _, _ = _case()
        client, module = self._client(use_case)
        body = {"message": {"text": "/start link_x", "chat": {"id": 5}, "from": {}}}
        with patch.object(module, "get_settings") as gs:
            gs.return_value.TELEGRAM_WEBHOOK_SECRET_TOKEN = "s3cret"
            self.assertEqual(client.post("/telegram/webhook", json=body).status_code, 403)
            ok = client.post(
                "/telegram/webhook", json=body, headers={"X-Telegram-Bot-Api-Secret-Token": "s3cret"}
            )
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()["reason"], "invalid_or_expired")
