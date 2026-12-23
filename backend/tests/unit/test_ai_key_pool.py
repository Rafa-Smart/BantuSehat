from app.application.ports.ai_key_store import StoredKey
from app.application.services.ai_key_pool import AIKeyPool, key_fingerprint
from app.domain.services.ai_routing import (
    CHAT, EMBEDDING, GEMINI, GROQ, OPENCODE, VISION, Verdict, classify_http, provider_order,
)


class Clock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


class FakeStore:
    def __init__(self, rows=None, fail=False) -> None:
        self.rows, self.fail, self.updates = rows or [], fail, []

    def list_keys(self):
        if self.fail:
            raise RuntimeError("db down")
        return list(self.rows)

    def update_key(self, key_id, fields):
        self.updates.append((key_id, fields))
        for i, r in enumerate(self.rows):  # database = sumber kebenaran setelah refresh
            if r.id == key_id and "status" in fields:
                self.rows[i] = StoredKey(**{**r.__dict__, "status": fields["status"]})


def row(i, provider, secret, **kw):
    return StoredKey(id=f"id{i}", provider=provider, ciphertext=f"enc:{secret}",
                     key_hash=key_fingerprint(secret), **kw)


def decrypt(token, provider):
    if not token.startswith("enc:"):
        raise ValueError("bad")
    return token[4:]


def make(rows=None, env=None, store=None, clock=None, fail=False):
    clock = clock or Clock()
    store = store or FakeStore(rows, fail)
    env = env or {}
    return AIKeyPool(store, decrypt, lambda p: env.get(p, []), clock=clock), store, clock


def secrets(leases):
    return [lease.secret for lease in leases]


def test_embedding_never_leaves_gemini_even_if_configured():
    assert provider_order(EMBEDDING, "groq,opencode") == (GEMINI,)
    assert provider_order(VISION, "opencode,gemini") == (GEMINI, GROQ)
    assert provider_order(CHAT, "gemini") == (GEMINI, GROQ, OPENCODE)
    assert provider_order(CHAT)[-1] == GEMINI


def test_round_robin_over_db_keys():
    pool, _, _ = make([row(1, GROQ, "a"), row(2, GROQ, "b")])
    firsts = [pool.leases(GROQ)[0].secret for _ in range(4)]
    assert firsts == ["a", "b", "a", "b"]


def test_env_fallback_when_table_empty_or_down():
    for kwargs in ({"rows": []}, {"fail": True}):
        pool, _, _ = make(env={GEMINI: ["envkey"]}, **kwargs)
        assert secrets(pool.leases(GEMINI)) == ["envkey"]


def test_new_key_in_table_is_picked_up_after_ttl_without_restart():
    store = FakeStore([])
    pool, _, clock = make(store=store, env={GROQ: ["old"]})
    assert secrets(pool.leases(GROQ)) == ["old"]
    store.rows.append(row(1, GROQ, "new"))
    clock.now += 61
    assert set(secrets(pool.leases(GROQ))) == {"old", "new"}


def test_rate_limit_cools_key_and_persists():
    pool, store, clock = make([row(1, GROQ, "a"), row(2, GROQ, "b")])
    lease = pool.leases(GROQ)[0]
    pool.report(lease, pool.judge(lease, 429, retry_after=120))
    assert secrets(pool.leases(GROQ)) == ["b"]
    assert store.updates[-1][1]["cooldown_until"] == clock.now + 120
    clock.now += 121
    assert set(secrets(pool.leases(GROQ))) == {"a", "b"}


def test_invalid_key_is_disabled_and_not_retried():
    pool, store, clock = make([row(1, GEMINI, "dead"), row(2, GEMINI, "ok")])
    lease = [x for x in pool.leases(GEMINI) if x.secret == "dead"][0]
    pool.report(lease, pool.judge(lease, 401))
    clock.now += 10_000
    pool._loaded_at = float("-inf")
    assert secrets(pool.leases(GEMINI)) == ["ok"]
    assert store.updates[0][1]["status"] == "invalid"


def test_client_error_does_not_penalise_key():
    pool, store, _ = make([row(1, GROQ, "a")])
    lease = pool.leases(GROQ)[0]
    pool.report(lease, pool.judge(lease, 400, body="bad prompt"))
    assert secrets(pool.leases(GROQ)) == ["a"] and store.updates == []


def test_gemini_400_api_key_invalid_is_treated_as_invalid_key():
    assert classify_http(400, body='{"error":{"status":"INVALID_ARGUMENT","message":"API key not valid"}}').verdict is Verdict.INVALID


def test_daily_quota_gets_long_cooldown_and_backoff_grows():
    assert classify_http(429, body="RequestsPerDay exceeded").cooldown_seconds >= 3600
    assert classify_http(429, failures=0).cooldown_seconds < classify_http(429, failures=3).cooldown_seconds
    assert classify_http(429, failures=10).cooldown_seconds <= 900


def test_lower_priority_number_used_first_and_priority_fallback():
    pool, _, _ = make([row(1, GROQ, "paid", priority=200), row(2, GROQ, "free", priority=10)])
    assert secrets(pool.leases(GROQ)) == ["free", "paid"]


def test_undecryptable_key_is_skipped_and_counted():
    bad = StoredKey(id="x", provider=GROQ, ciphertext="garbage", key_hash="h")
    pool, _, _ = make([bad, row(2, GROQ, "good")])
    assert secrets(pool.leases(GROQ)) == ["good"]
    assert pool.snapshot([GROQ])[GROQ]["undecryptable"] == 1


def test_disabled_key_ignored_and_providers_isolated():
    pool, _, _ = make([row(1, GROQ, "off", status="disabled"), row(2, GEMINI, "g")])
    assert pool.leases(GROQ) == [] and secrets(pool.leases(GEMINI)) == ["g"]
    assert not pool.has_keys(GROQ)


def test_success_resets_failures_and_use_write_is_throttled():
    pool, store, clock = make([row(1, GROQ, "a")])
    lease = pool.leases(GROQ)[0]
    pool.report(lease, pool.judge(lease, 503))
    pool.report(lease, pool.judge(lease, 200))
    assert store.updates[-1][1]["consecutive_failures"] == 0
    n = len(store.updates)
    pool.report(lease, pool.judge(lease, 200))
    assert len(store.updates) == n


# ─── rotasi di lapisan transport (run_sync) ────────────────────────────────────

import io
import urllib.error

import pytest

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.ai.ai_rotation import run_sync


def _http_error(code, body=b"", retry_after=None):
    headers = {"Retry-After": str(retry_after)} if retry_after else {}
    return urllib.error.HTTPError("http://x", code, "err", headers, io.BytesIO(body))


def test_run_sync_rotates_to_next_key_on_rate_limit():
    pool, _, _ = make([row(1, GEMINI, "a"), row(2, GEMINI, "b")])
    used = []

    def attempt(key):
        used.append(key)
        if key == "a":
            raise _http_error(429, retry_after=30)
        return "ok"

    assert run_sync(pool, GEMINI, attempt) == "ok"
    assert used == ["a", "b"]
    assert secrets(pool.leases(GEMINI)) == ["b"]  # "a" masih cooldown, tanpa pemanggilan ulang


def test_run_sync_does_not_rotate_on_client_error_and_reraises():
    pool, store, _ = make([row(1, GEMINI, "a"), row(2, GEMINI, "b")])
    calls = []

    def attempt(key):
        calls.append(key)
        raise _http_error(404)

    with pytest.raises(urllib.error.HTTPError):
        run_sync(pool, GEMINI, attempt)
    assert len(calls) == 1 and store.updates == []


def test_run_sync_exhausted_keys_reraises_last_error_and_next_call_says_busy():
    pool, _, _ = make([row(1, GROQ, "a")])
    with pytest.raises(urllib.error.HTTPError):
        run_sync(pool, GROQ, lambda k: (_ for _ in ()).throw(_http_error(429, retry_after=60)))
    with pytest.raises(ThirdPartyServiceError, match="dibatasi"):
        run_sync(pool, GROQ, lambda k: "never")


def test_run_sync_without_any_key_says_no_active_key():
    pool, _, _ = make([])
    with pytest.raises(ThirdPartyServiceError, match="Tidak ada kunci"):
        run_sync(pool, OPENCODE, lambda k: "never")


def test_run_sync_explicit_key_bypasses_pool_state():
    pool, store, _ = make([row(1, GEMINI, "dbkey")])
    assert run_sync(pool, GEMINI, lambda k: k, explicit_keys=("mine",)) == "mine"
    assert store.updates == []


# ─── readiness ────────────────────────────────────────────────────────────────

import asyncio

from app.application.use_cases.check_system_readiness import CheckSystemReadinessUseCase


def _readiness(gemini_keys, probe, env_key="", snapshot=None):
    settings = SimpleNamespace(GEMINI_API_KEY=env_key, GEMINI_MODEL="m", SUPABASE_URL="", SUPABASE_SERVICE_ROLE_KEY="",
                               ENVIRONMENT="production", PROJECT_NAME="t")
    use_case = CheckSystemReadinessUseCase(lambda: True, probe, gemini_keys, snapshot)
    return asyncio.run(use_case.execute(settings=settings, supabase=SimpleNamespace(is_configured=False)))


from types import SimpleNamespace  # noqa: E402


def test_readiness_gemini_ok_when_only_table_key_is_healthy():
    async def probe(key, model):
        return key == "table-good-key-123456"

    result = _readiness(lambda: ["table-bad-key-1234567", "table-good-key-123456"], probe)
    assert result.payload["checks"]["gemini"] is True


def test_readiness_gemini_false_without_any_key_and_probe_not_called():
    calls = []

    async def probe(key, model):
        calls.append(key)
        return True

    assert _readiness(lambda: [], probe).payload["checks"]["gemini"] is False and calls == []


def test_readiness_reports_key_counts_only_when_snapshot_given():
    async def probe(key, model):
        return True

    with_snapshot = _readiness(None, probe, snapshot=lambda: {"groq": {"active": 2}})
    assert with_snapshot.payload["ai_keys"] == {"groq": {"active": 2}}
    assert "ai_keys" not in _readiness(None, probe).payload


def test_env_keys_ignore_template_placeholders(monkeypatch):
    from types import SimpleNamespace

    from app.infrastructure.ai import ai_keys

    monkeypatch.setattr(ai_keys, "get_settings", lambda: SimpleNamespace(
        GEMINI_API_KEY="AIzaSy...", GROQ_API_KEY="gsk_real_one, your-groq-key", OPENCODE_API_KEY=""))
    assert ai_keys.env_keys("gemini") == []
    assert ai_keys.env_keys("groq") == ["gsk_real_one"]
    assert ai_keys.env_keys("opencode") == []
