"""Penjadwal GitHub Actions: tiap dispatcher memakai secret-nya sendiri.

Regresi: dulu satu secret Telegram dikirim ke ketiga endpoint, sehingga web push dan
notifikasi konsultasi selalu ditolak 403 di produksi.
"""
import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("dispatch_notifications", ROOT / "scripts" / "dispatch_notifications.py")
dispatch = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dispatch)


def _router_secret(router: str, path_suffix: str) -> str:
    text = (ROOT / "backend/app/presentation/api/v1/routers" / router).read_text(encoding="utf-8")
    block = text.split(f'@router.post("{path_suffix}")', 1)[1].split("@router.", 1)[0]
    return re.search(r"settings(?:\(\))?\.([A-Z_]+_DISPATCH_SECRET)", block).group(1)


def test_each_dispatcher_sends_the_secret_its_endpoint_checks():
    backend_secret = {
        "/api/v1/telegram/dispatch-due": _router_secret("telegram_router.py", "/dispatch-due"),
        "/api/v1/notifications/dispatch-due": _router_secret("web_notifications_router.py", "/dispatch-due"),
        "/api/v1/notifications/consultations/dispatch-due":
            _router_secret("web_notifications_router.py", "/consultations/dispatch-due"),
    }
    from bantusehat_setup import prod
    github_to_env = {name: source for name, source, _ in prod.GITHUB_SECRETS}
    for path, env_name in dispatch.DISPATCHERS:
        assert github_to_env[env_name] == backend_secret[path.split("?")[0]]


def test_workflow_passes_every_dispatcher_secret():
    workflow = (ROOT / ".github/workflows/notification-dispatch.yml").read_text(encoding="utf-8")
    for _, env_name in dispatch.DISPATCHERS:
        assert f"{env_name}: ${{{{ secrets.{env_name} }}}}" in workflow


def test_specific_secret_falls_back_to_main_like_the_backend():
    env = {"HEALTY_NOTIFICATION_CRON_SECRET": "main"}
    assert dispatch.secret_for("HEALTY_WEB_PUSH_DISPATCH_SECRET", env) == "main"
    env["HEALTY_WEB_PUSH_DISPATCH_SECRET"] = " push "
    assert dispatch.secret_for("HEALTY_WEB_PUSH_DISPATCH_SECRET", env) == "push"
