"""Kunci Supabase lokal (docker compose) publik di repo: produksi wajib menolaknya."""
import base64
import json
import re
from pathlib import Path

import pytest

from app.application.use_cases.check_system_readiness import _is_configured_supabase_url
from app.core.config import Settings, assert_production_safe
from app.core.supabase_credentials import (
    is_allowed_supabase_target,
    is_local_dev_key,
    is_service_key,
)

COMPOSE = Path(__file__).resolve().parents[2] / "docker-compose.yml"


def _jwt(claims: dict) -> str:
    enc = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).rstrip(b"=").decode()  # noqa: E731
    return f"{enc({'alg': 'HS256', 'typ': 'JWT'})}.{enc(claims)}.sig"


LOCAL_SERVICE = _jwt({"iss": "bantusehat-local-dev", "role": "service_role"})
LOCAL_ANON = _jwt({"iss": "bantusehat-local-dev", "role": "anon"})
CLOUD_SERVICE = _jwt({"iss": "supabase", "role": "service_role"})


def test_compose_keys_carry_local_issuer():
    text = COMPOSE.read_text(encoding="utf-8")
    service = re.search(r"SERVICE_ROLE_KEY: &service-key (\S+)", text).group(1)
    anon = re.search(r"ANON_KEY: &anon-key (\S+)", text).group(1)
    assert is_local_dev_key(service) and is_service_key(service)
    assert is_local_dev_key(anon) and not is_service_key(anon)


def test_cloud_and_new_format_keys_are_not_local():
    assert not is_local_dev_key(CLOUD_SERVICE)
    assert not is_local_dev_key("sb_secret_abc")
    assert not is_local_dev_key("")
    assert not is_local_dev_key("eyJ.bukan-jwt")


@pytest.mark.parametrize("env", ["production", " Production "])
def test_production_rejects_local_keys(env):
    settings = Settings(_env_file=None, ENVIRONMENT=env, SUPABASE_SERVICE_ROLE_KEY=LOCAL_SERVICE)
    with pytest.raises(RuntimeError):
        assert_production_safe(settings)
    settings = Settings(_env_file=None, ENVIRONMENT=env, SUPABASE_ANON_KEY=LOCAL_ANON)
    with pytest.raises(RuntimeError):
        assert_production_safe(settings)


def test_development_accepts_local_keys_and_production_accepts_cloud_keys():
    assert_production_safe(Settings(_env_file=None, ENVIRONMENT="development", SUPABASE_SERVICE_ROLE_KEY=LOCAL_SERVICE))
    assert_production_safe(Settings(_env_file=None, ENVIRONMENT="production", SUPABASE_SERVICE_ROLE_KEY=CLOUD_SERVICE))


def test_local_target_requires_local_key():
    assert is_allowed_supabase_target("http://supabase-gateway:8000", LOCAL_SERVICE)
    assert is_allowed_supabase_target("http://localhost:54321", LOCAL_SERVICE)
    # Kunci cloud asli tidak boleh dikirim ke host lokal atau lewat HTTP.
    assert not is_allowed_supabase_target("http://supabase-gateway:8000", CLOUD_SERVICE)
    assert not is_allowed_supabase_target("http://evil.example:8000", LOCAL_SERVICE)
    assert not is_allowed_supabase_target("http://user:pw@localhost:54321", LOCAL_SERVICE)
    assert is_allowed_supabase_target("https://abc.supabase.co", CLOUD_SERVICE)
    assert not is_allowed_supabase_target("http://abc.supabase.co", CLOUD_SERVICE)


def test_readiness_accepts_compose_gateway_only_outside_production():
    url = "http://supabase-gateway:8000"
    assert _is_configured_supabase_url(url, allow_local=True, service_key=LOCAL_SERVICE)
    assert not _is_configured_supabase_url(url, allow_local=False, service_key=LOCAL_SERVICE)
    assert not _is_configured_supabase_url(url, allow_local=True, service_key=CLOUD_SERVICE)


# ─── kunci enkripsi lokal ─────────────────────────────────────────────────────

from app.core.encryption import DataEncryptor  # noqa: E402
from app.core.supabase_credentials import LOCAL_DEV_DATA_KEY, uses_local_dev_data_key  # noqa: E402


def test_compose_backend_uses_exactly_the_key_backend_code_knows_and_ignores_env_keyring():
    text = COMPOSE.read_text(encoding="utf-8")
    assert re.search(r"BANTUSEHAT_LOCAL_ENCRYPTION_KEY:-([^}\s]+)\}", text).group(1) == LOCAL_DEV_DATA_KEY
    assert 'DATA_ENCRYPTION_KEYS: ""' in text and 'DATA_ENCRYPTION_ACTIVE_KEY_ID: ""' in text


def test_local_data_key_is_a_valid_aes_256_key():
    enc = DataEncryptor.from_settings(Settings(_env_file=None, DATA_ENCRYPTION_KEY=LOCAL_DEV_DATA_KEY))
    assert enc.is_configured


@pytest.mark.parametrize("single, ring", [
    (LOCAL_DEV_DATA_KEY, ""),
    (f"v9:{LOCAL_DEV_DATA_KEY}", ""),
    ("", json.dumps({"old": LOCAL_DEV_DATA_KEY})),
])
def test_production_refuses_the_public_local_encryption_key(single, ring):
    assert uses_local_dev_data_key(single, ring)
    settings = Settings(_env_file=None, ENVIRONMENT="production", SUPABASE_SERVICE_ROLE_KEY=CLOUD_SERVICE,
                        DATA_ENCRYPTION_KEY=single, DATA_ENCRYPTION_KEYS=ring)
    with pytest.raises(RuntimeError, match="enkripsi lokal"):
        assert_production_safe(settings)


def test_own_random_key_and_broken_keyring_json_are_not_mistaken_for_the_local_key():
    own = base64.urlsafe_b64encode(b"\x01" * 32).decode()
    assert not uses_local_dev_data_key(own, "")
    assert not uses_local_dev_data_key("", "{bukan json")
    assert_production_safe(Settings(_env_file=None, ENVIRONMENT="production",
                                    SUPABASE_SERVICE_ROLE_KEY=CLOUD_SERVICE, DATA_ENCRYPTION_KEY=own))


def test_settings_blank_out_template_placeholder_ai_keys():
    s = Settings(_env_file=None, GEMINI_API_KEY="AIzaSy...", GROQ_API_KEY="gsk_a, your-groq-key\ngsk_b",
                 OPENCODE_API_KEY="replace-me")
    assert s.GEMINI_API_KEY == "" and s.OPENCODE_API_KEY == ""
    assert s.GROQ_API_KEY == "gsk_a,gsk_b"
    assert Settings(_env_file=None, GEMINI_API_KEY="AIzaRealKey123").GEMINI_API_KEY == "AIzaRealKey123"
