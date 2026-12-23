"""Pemeriksaan untuk ``doctor`` dan ``status``: fungsi murni, jaringan lewat ``get`` yang bisa diganti."""
from __future__ import annotations

import json

from .catalog import AUTO_SECRETS, SERVICES, Service
from .checks import CHECKS, INVALID, UNKNOWN, VALID, CheckResult, HttpGet, http_get
from .envfile import is_placeholder

DEFAULT_BACKEND_URL = "https://rafa-smart-ai-healty-backend.hf.space"
DEFAULT_SPACE_GIT_URL = "https://huggingface.co/spaces/rafa-smart-ai/healty-backend"
GITHUB_SECRETS = ("HEALTY_NOTIFICATION_CRON_SECRET", "HEALTY_WEB_PUSH_DISPATCH_SECRET",
                  "HEALTY_CONSULTATION_DISPATCH_SECRET", "HEALTY_BACKEND_URL")
_VAPID = ("WEB_PUSH_VAPID_PUBLIC_KEY", "WEB_PUSH_VAPID_PRIVATE_KEY")


def backend_url(env: dict[str, str]) -> str:
    """HEALTY_BACKEND_URL > turunan HF_SPACE_URL (Space milik sendiri) > Space bawaan proyek."""
    explicit = (env.get("HEALTY_BACKEND_URL") or "").strip().rstrip("/")
    if explicit:
        return explicit
    from .secrets_sync import space_host, space_id
    derived = space_host(space_id(env.get("HF_SPACE_URL") or ""))
    return derived or DEFAULT_BACKEND_URL


def template_gaps(env: dict[str, str], example: dict[str, str]) -> list[str]:
    """Kunci yang ada di .env.example tetapi tidak ada sama sekali di .env."""
    return sorted(k for k in example if k not in env)


def auto_gaps(env: dict[str, str]) -> list[str]:
    """Kunci internal yang seharusnya dibuat otomatis oleh ``./bantusehat setup`` tetapi masih kosong."""
    gaps = [k for k in ("DATA_ENCRYPTION_KEY", *AUTO_SECRETS) if is_placeholder(env.get(k))]
    if any(is_placeholder(env.get(k)) for k in _VAPID):
        gaps += [k for k in _VAPID if is_placeholder(env.get(k))]
    return gaps


def _service_values(svc: Service, env: dict[str, str]) -> dict[str, str] | None:
    values = {f.env: env.get(f.env, "") for f in svc.fields}
    return None if any(is_placeholder(v) for v in values.values()) else values


def live_results(env: dict[str, str], get: HttpGet = http_get) -> list[tuple[Service, CheckResult]]:
    """Uji kunci yang terisi langsung ke penyedianya (sama dengan yang dipakai saat setup)."""
    results = []
    for svc in SERVICES:
        values = _service_values(svc, env) if svc.check else None
        if values is not None:
            results.append((svc, CHECKS[svc.check](values, get)))
    return results


def webhook_state(token: str, expected_url: str, get: HttpGet = http_get) -> CheckResult:
    """Apakah Telegram benar-benar mengirim update ke backend produksi."""
    code, body = get(f"https://api.telegram.org/bot{token}/getWebhookInfo", {})
    if code in (400, 401, 403, 404):
        return CheckResult(INVALID, f"Telegram menolak token (HTTP {code}).")
    if code != 200:
        return CheckResult(UNKNOWN, "Tidak bisa membaca status webhook dari Telegram.")
    try:
        info = json.loads(body or b"{}").get("result", {})
    except ValueError:
        return CheckResult(UNKNOWN, "Balasan Telegram tidak terbaca.")
    url = info.get("url") or ""
    if not url:
        return CheckResult(INVALID, "Webhook belum terpasang. Backend memasangnya saat start bila "
                                    "TELEGRAM_WEBHOOK_SECRET_TOKEN terisi; jalankan ulang backend.")
    if url != expected_url:
        return CheckResult(INVALID, f"Webhook menunjuk ke {url}, bukan {expected_url}.")
    error = info.get("last_error_message")
    if error:
        return CheckResult(INVALID, f"Webhook terpasang tetapi Telegram melaporkan error: {error}")
    return CheckResult(VALID, f"Webhook aktif ({info.get('pending_update_count', 0)} update menunggu).")


def missing_github_secrets(listing: str) -> list[str]:
    """Dari keluaran ``gh secret list`` (kolom pertama = nama) -> secret cron yang belum ada."""
    names = {line.split()[0] for line in listing.splitlines() if line.strip()}
    return [s for s in GITHUB_SECRETS if s not in names]
