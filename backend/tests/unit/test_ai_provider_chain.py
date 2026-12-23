import io
import json
import urllib.error
from types import SimpleNamespace
from unittest.mock import patch

import pytest

from app.application.ports.ai_key_store import StoredKey
from app.application.services.ai_key_pool import AIKeyPool, key_fingerprint
from app.infrastructure.ai import groq_key_pool, opencode_chat_client
from app.infrastructure.ai.groq_clinical_service import GroqClinicalService
from app.infrastructure.ai.opencode_chat_client import OpenCodeChatClient


class Store:
    def __init__(self, rows):
        self.rows = rows

    def list_keys(self):
        return self.rows

    def update_key(self, key_id, fields):
        pass


def pool_with(provider, *secrets):
    rows = [StoredKey(id=f"i{n}", provider=provider, ciphertext=f"enc:{s}", key_hash=key_fingerprint(s))
            for n, s in enumerate(secrets)]
    return AIKeyPool(Store(rows), lambda t, p: t[4:], lambda p: [])


class FakeResp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def ok_body(text):
    return FakeResp(json.dumps({"choices": [{"message": {"content": text}}]}).encode())


def http_error(code):
    return urllib.error.HTTPError("u", code, "e", {"Retry-After": "60"}, io.BytesIO(b""))


SETTINGS = SimpleNamespace(OPENCODE_CHAT_MODEL="zen-model", OPENCODE_API_KEY="", OPENCODE_BASE_URL="https://oc.test/v1")


def test_opencode_unavailable_without_model_or_key():
    with patch.object(opencode_chat_client, "get_settings",
                      return_value=SimpleNamespace(OPENCODE_CHAT_MODEL="", OPENCODE_API_KEY="k", OPENCODE_BASE_URL="")):
        assert not OpenCodeChatClient().available()
    with patch.object(opencode_chat_client, "get_settings", return_value=SETTINGS):
        assert not OpenCodeChatClient().available()  # model ada, kunci tidak


def test_opencode_rotates_keys_and_sends_bearer_to_configured_endpoint():
    pool = pool_with("opencode", "k1", "k2")
    seen = []

    def fake_urlopen(req, timeout=None):
        seen.append((req.full_url, req.get_header("Authorization"), json.loads(req.data)["model"]))
        if req.get_header("Authorization") == "Bearer k1":
            raise http_error(429)
        return ok_body("halo")

    with patch.object(opencode_chat_client, "get_settings", return_value=SETTINGS), \
            patch.object(opencode_chat_client, "get_ai_key_pool", return_value=pool), \
            patch("urllib.request.urlopen", fake_urlopen):
        assert OpenCodeChatClient().chat({"messages": []}, 5) == "halo"
    assert [s[1] for s in seen] == ["Bearer k1", "Bearer k2"]
    assert seen[0][0] == "https://oc.test/v1/chat/completions" and seen[0][2] == "zen-model"


class FakeOpenCode:
    def __init__(self, text=None, usable=True, boom=False):
        self.text, self.usable, self.boom, self.calls = text, usable, boom, 0

    def available(self):
        return self.usable

    def chat(self, payload, timeout):
        self.calls += 1
        if self.boom:
            raise RuntimeError("x")
        return self.text


class FakeGemini:
    def __init__(self):
        self.calls = 0

    def generate_clinical_response(self, *a, **k):
        self.calls += 1
        return "dari-gemini"


def groq_service(opencode):
    with patch("app.infrastructure.ai.groq_clinical_service.get_settings",
               return_value=SimpleNamespace(GROQ_API_KEY="", GROQ_CHAT_MODEL="m", GEMINI_API_KEY="", GEMINI_MODEL="")):
        service = GroqClinicalService(api_key="gk1")
    service.gemini_fallback, service.opencode = FakeGemini(), opencode
    return service


@pytest.mark.parametrize(("opencode", "expected", "gemini_calls"), [
    (FakeOpenCode("dari-opencode"), "dari-opencode", 0),
    (FakeOpenCode(usable=False), "dari-gemini", 1),
    (FakeOpenCode(boom=True), "dari-gemini", 1),
])
def test_chat_chain_groq_then_opencode_then_gemini(opencode, expected, gemini_calls):
    service = groq_service(opencode)
    with patch("app.infrastructure.ai.groq_clinical_service.post_groq_sync_with_round_robin",
               side_effect=http_error(429)):
        assert service.generate_clinical_response("batuk", [], None) == expected
    assert service.gemini_fallback.calls == gemini_calls


def test_groq_posts_use_shared_pool_when_table_has_groq_keys():
    pool = pool_with("groq", "g1", "g2")
    used = []

    def fake_urlopen(req, timeout=None):
        used.append(req.get_header("Authorization"))
        if len(used) == 1:
            raise http_error(429)
        return ok_body("ok")

    with patch.object(groq_key_pool, "_stored_pool", return_value=pool), patch("urllib.request.urlopen", fake_urlopen):
        data = groq_key_pool.post_groq_sync_with_round_robin("https://api.groq.com/x", {"a": 1}, ["envkey"])
    assert data["choices"][0]["message"]["content"] == "ok"
    assert used == ["Bearer g1", "Bearer g2"]  # kunci env diabaikan: tabel yang berlaku


def test_groq_legacy_env_path_when_table_has_no_groq_keys():
    with patch.object(groq_key_pool, "_stored_pool", return_value=None), \
            patch("urllib.request.urlopen", lambda req, timeout=None: ok_body("lama")):
        data = groq_key_pool.post_groq_sync_with_round_robin("https://api.groq.com/x", {}, ["envkey"])
    assert data["choices"][0]["message"]["content"] == "lama"
