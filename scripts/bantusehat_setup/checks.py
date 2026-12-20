"""Uji kunci API langsung ke penyedianya dengan panggilan baca paling ringan.

Kunci hanya dikirim ke penyedia pemiliknya. Gemini, Groq, Daily, dan Supabase
menerima kunci lewat header; Telegram memang mewajibkan token di path URL.
"""
from __future__ import annotations

import json
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass, field

HttpGet = Callable[[str, dict], "tuple[int, bytes]"]

VALID, INVALID, UNKNOWN = "valid", "invalid", "unknown"


@dataclass
class CheckResult:
    status: str
    detail: str = ""
    extra: dict = field(default_factory=dict)


def http_get(url: str, headers: dict, timeout: float = 8.0) -> tuple[int, bytes]:
    req = urllib.request.Request(url, headers={**headers, "User-Agent": "bantusehat-setup"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status, resp.read(65536)
    except urllib.error.HTTPError as exc:
        return exc.code, b""
    except (urllib.error.URLError, TimeoutError, OSError):
        return 0, b""


def _classify(code: int, provider: str) -> CheckResult:
    if code == 200:
        return CheckResult(VALID, f"Kunci aktif (dicek ke {provider}).")
    if code in (400, 401, 403):
        return CheckResult(INVALID, f"{provider} menolak kunci ini (HTTP {code}).")
    if code == 0:
        return CheckResult(UNKNOWN, f"Tidak bisa menghubungi {provider} (offline?).")
    return CheckResult(UNKNOWN, f"{provider} membalas HTTP {code}; kunci belum bisa dipastikan.")


def check_gemini(values: dict, get: HttpGet = http_get) -> CheckResult:
    code, _ = get("https://generativelanguage.googleapis.com/v1beta/models?pageSize=1",
                  {"x-goog-api-key": values["GEMINI_API_KEY"]})
    return _classify(code, "Google")


def check_groq(values: dict, get: HttpGet = http_get) -> CheckResult:
    code, _ = get("https://api.groq.com/openai/v1/models",
                  {"Authorization": f"Bearer {values['GROQ_API_KEY']}"})
    return _classify(code, "Groq")


def check_daily(values: dict, get: HttpGet = http_get) -> CheckResult:
    code, _ = get("https://api.daily.co/v1/",
                  {"Authorization": f"Bearer {values['DAILY_API_KEY']}"})
    return _classify(code, "Daily")


def check_telegram(values: dict, get: HttpGet = http_get) -> CheckResult:
    code, body = get(f"https://api.telegram.org/bot{values['TELEGRAM_BOT_TOKEN']}/getMe", {})
    result = _classify(code, "Telegram")
    if result.status == VALID:
        try:
            username = json.loads(body or b"{}").get("result", {}).get("username", "")
        except ValueError:
            username = ""
        if username:
            result.extra["TELEGRAM_BOT_USERNAME"] = username
            result.detail = f"Bot @{username} aktif (dicek ke Telegram)."
    return result


def _supabase_headers(key: str) -> dict:
    headers = {"apikey": key}
    if key.startswith("eyJ"):  # kunci JWT lama juga perlu Authorization
        headers["Authorization"] = f"Bearer {key}"
    return headers


def check_supabase(values: dict, get: HttpGet = http_get) -> CheckResult:
    base = values["SUPABASE_URL"].rstrip("/")
    code, _ = get(f"{base}/auth/v1/settings", _supabase_headers(values["SUPABASE_PUBLISHABLE_KEY"]))
    public = _classify(code, "Supabase")
    if public.status != VALID:
        public.detail = "Publishable key: " + public.detail
        return public
    code, _ = get(f"{base}/auth/v1/admin/users?page=1&per_page=1",
                  _supabase_headers(values["SUPABASE_SECRET_KEY"]))
    secret = _classify(code, "Supabase")
    if secret.status != VALID:
        secret.detail = "Secret key: " + secret.detail
        return secret
    return CheckResult(VALID, "URL, publishable key, dan secret key aktif (dicek ke Supabase).")


CHECKS = {
    "gemini": check_gemini,
    "groq": check_groq,
    "daily": check_daily,
    "telegram": check_telegram,
    "supabase": check_supabase,
}
