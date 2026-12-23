"""Jalur A/B/C: prasyarat up/dev, sinkron secret produksi, dan langkah baru setup prod."""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from bantusehat_setup import diagnose, localenv, prod, secrets_sync, wizard  # noqa: E402
from bantusehat_setup.envfile import read_env  # noqa: E402

REPO = Path(__file__).resolve().parents[3]
SECRET = "s3cr3t-value-never-printed"


class FakeIO:
    def __init__(self, answers=()):
        self.answers, self.lines = list(answers), []

    def ui(self):
        nxt = lambda _p: self.answers.pop(0) if self.answers else ""
        return wizard.UI(out=self.lines.append, ask=nxt, ask_secret=nxt, color=False)

    @property
    def text(self):
        return "\n".join(self.lines)


class Runner:
    """Pengganti subprocess.run: catat argv + stdin, jawab per perintah."""

    def __init__(self, replies=None):
        self.calls, self.replies = [], replies or {}

    def __call__(self, argv, input=None, **_kw):
        self.calls.append((argv, input))
        for prefix, reply in self.replies.items():
            if " ".join(argv).startswith(prefix):
                if isinstance(reply, BaseException):
                    raise reply
                code, out, err = reply
                return subprocess.CompletedProcess(argv, code, out, err)
        return subprocess.CompletedProcess(argv, 0, "", "")


@pytest.fixture
def root(tmp_path):
    for name in (".env.example", "web/.env.example"):
        dst = tmp_path / name
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text((REPO / name).read_text(encoding="utf-8"), encoding="utf-8")
    return tmp_path


# ─── up/dev: .env otomatis ────────────────────────────────────────────────────

def test_up_on_fresh_clone_creates_env_with_encryption_key(root):
    io = FakeIO()
    created = localenv.ensure_local_env(io.ui(), wizard.Paths(root), "docker")
    env = read_env(root / ".env")
    assert "DATA_ENCRYPTION_KEY" in created and env["DATA_ENCRYPTION_KEY"]
    assert env["BANTUSEHAT_MODE"] == "docker"
    assert (root / "web" / ".env.local").exists()
    assert env["DATA_ENCRYPTION_KEY"] not in io.text


def test_second_run_changes_nothing_and_keeps_existing_key_and_mode(root):
    paths = wizard.Paths(root)
    localenv.ensure_local_env(FakeIO().ui(), paths, "cloud")
    before = (root / ".env").read_text(encoding="utf-8")
    assert localenv.ensure_local_env(FakeIO().ui(), paths, "docker") == []
    assert (root / ".env").read_text(encoding="utf-8") == before  # mode cloud tidak ditimpa oleh up


def test_missing_templates_still_produce_a_usable_env(tmp_path):
    localenv.ensure_local_env(FakeIO().ui(), wizard.Paths(tmp_path), "docker")
    assert read_env(tmp_path / ".env")["DATA_ENCRYPTION_KEY"]


# ─── Docker ───────────────────────────────────────────────────────────────────

@pytest.mark.parametrize("which, replies, expect", [
    (lambda _b: None, {}, "belum terpasang"),
    (lambda b: "/usr/bin/docker", {"docker compose version": (1, "", "")}, "Plugin 'docker compose'"),
    (lambda b: "/usr/bin/docker", {"docker info": (1, "", "permission denied while trying to connect")}, "usermod"),
    (lambda b: "/usr/bin/docker", {"docker info": (1, "", "Cannot connect to the Docker daemon")}, "belum berjalan"),
    (lambda b: "/usr/bin/docker", {"docker info": subprocess.TimeoutExpired("docker", 30)}, "tidak menjawab"),
    (lambda b: "/usr/bin/docker", {}, ""),
])
def test_docker_problem_names_the_actual_cause(which, replies, expect):
    problem = localenv.docker_problem(Runner(replies), which)
    assert (expect in problem) if expect else problem == ""


# ─── dev: Supabase harus terjangkau ───────────────────────────────────────────

def test_dev_rejects_placeholder_supabase_and_points_to_both_fixes():
    msg = localenv.cloud_supabase_problem({"SUPABASE_URL": "https://your-project-id.supabase.co"}, lambda _p: False)
    assert "setup cloud" in msg and "up" in msg


def test_dev_rejects_local_supabase_url_that_is_not_running():
    env = {"SUPABASE_URL": "http://localhost:54321", "SUPABASE_SECRET_KEY": "x" * 40}
    assert "tidak berjalan" in localenv.cloud_supabase_problem(env, lambda _p: False)
    assert localenv.cloud_supabase_problem(env, lambda p: p == "54321") == ""


def test_dev_accepts_cloud_supabase_and_legacy_service_role_key():
    env = {"SUPABASE_URL": "https://abc.supabase.co", "SUPABASE_SERVICE_ROLE_KEY": "eyJ" + "a" * 60}
    assert localenv.cloud_supabase_problem(env, lambda _p: False) == ""


# ─── secret produksi ──────────────────────────────────────────────────────────

def test_space_id_and_host_follow_hf_naming():
    assert secrets_sync.space_id("https://huggingface.co/spaces/Rafa_X/my.app.git") == "Rafa_X/my.app"
    assert secrets_sync.space_host("Rafa_X/my.app") == "https://rafa-x-my-app.hf.space"
    assert secrets_sync.space_id("https://example.com/x") == ""


def test_backend_url_prefers_explicit_then_own_space_then_default():
    assert diagnose.backend_url({"HEALTY_BACKEND_URL": "https://api.x.id/"}) == "https://api.x.id"
    assert diagnose.backend_url({"HF_SPACE_URL": "https://huggingface.co/spaces/me/app"}) == "https://me-app.hf.space"
    assert diagnose.backend_url({}) == diagnose.DEFAULT_BACKEND_URL


HF_LS = "NAME\tUPDATED\nDATA_ENCRYPTION_KEY\t2026-01-01\nGEMINI_API_KEY\t2026-01-01\n"


def test_hf_push_sends_only_new_values_over_stdin_and_never_overwrites():
    env = {"DATA_ENCRYPTION_KEY": "LAPTOP-KEY", "GEMINI_API_KEY": "g", "TELEGRAM_DISPATCH_SECRET": SECRET,
           "GROQ_API_KEY": ""}
    wanted = [("DATA_ENCRYPTION_KEY", "DATA_ENCRYPTION_KEY"), ("GEMINI_API_KEY", "GEMINI_API_KEY"),
              ("TELEGRAM_DISPATCH_SECRET", "TELEGRAM_DISPATCH_SECRET"), ("GROQ_API_KEY", "GROQ_API_KEY")]
    run = Runner({"hf spaces secrets ls": (0, HF_LS, "")})
    result = secrets_sync.push_hf(run, "me/app", env, wanted)
    assert result.ok and result.sent == ["TELEGRAM_DISPATCH_SECRET"]
    assert set(result.kept) == {"DATA_ENCRYPTION_KEY", "GEMINI_API_KEY"} and result.missing == ["GROQ_API_KEY"]
    argv, stdin = run.calls[-1]
    assert stdin == f"TELEGRAM_DISPATCH_SECRET={SECRET}\n"
    assert all(SECRET not in " ".join(a) and "LAPTOP-KEY" not in " ".join(a) for a, _ in run.calls)
    assert "LAPTOP-KEY" not in (stdin or "")


def test_hf_push_nothing_to_send_makes_no_write_call():
    run = Runner({"hf spaces secrets ls": (0, HF_LS, "")})
    result = secrets_sync.push_hf(run, "me/app", {"GEMINI_API_KEY": "g"}, [("GEMINI_API_KEY", "GEMINI_API_KEY")])
    assert result.ok and not result.sent and len(run.calls) == 1


@pytest.mark.parametrize("replies", [
    {"hf spaces secrets ls": (1, "", "401")},
    {"hf spaces secrets ls": FileNotFoundError()},
])
def test_hf_push_fails_clearly_when_cli_missing_or_not_logged_in(replies):
    result = secrets_sync.push_hf(Runner(replies), "me/app", {"A": "1"}, [("A", "A")])
    assert not result.ok and "hf auth login" in result.error


def test_hf_push_reports_rejected_write():
    run = Runner({"hf spaces secrets ls": (0, "NAME\n", ""), "hf spaces secrets add": (1, "", "403")})
    result = secrets_sync.push_hf(run, "me/app", {"A": "1"}, [("A", "A")])
    assert not result.ok and "Write" in result.error


def test_github_push_uses_stdin_and_skips_empty_values():
    run = Runner()
    result = secrets_sync.push_github(run, [("CRON", SECRET), ("URL", "")])
    assert result.sent == ["CRON"] and result.missing == ["URL"]
    assert run.calls == [(["gh", "secret", "set", "CRON"], SECRET)]


def test_github_push_stops_at_first_rejection():
    run = Runner({"gh secret set": (1, "", "HTTP 404")})
    result = secrets_sync.push_github(run, [("A", "1"), ("B", "2")])
    assert not result.ok and len(run.calls) == 1 and "gh auth login" in result.error


# ─── bukti kecocokan laptop vs backend ────────────────────────────────────────

def _ready(ai_keys=None, operator=True):
    payload = {"status": "ready", "checks": {}}
    if operator:
        payload["schema_checks"] = {}
        if ai_keys is not None:
            payload["ai_keys"] = ai_keys
    return lambda _u, _h: (200, json.dumps(payload).encode())


def test_wrong_dispatch_secret_is_reported_not_guessed():
    ok, msg = secrets_sync.wait_keys_readable(_ready(operator=False), "https://b", SECRET, sleep=lambda _s: None)
    assert not ok and "TELEGRAM_DISPATCH_SECRET" in msg


def test_undecryptable_key_means_encryption_key_mismatch():
    get = _ready({"groq": {"active": 0, "undecryptable": 1}})
    ok, msg = secrets_sync.wait_keys_readable(get, "https://b", SECRET, sleep=lambda _s: None)
    assert not ok and "DATA_ENCRYPTION_KEY" in msg and "groq=1" in msg


def test_pass_only_after_the_whole_cache_window():
    sleeps = []
    get = _ready({"gemini": {"active": 2, "undecryptable": 0}})
    ok, _ = secrets_sync.wait_keys_readable(get, "https://b", SECRET, sleep=sleeps.append)
    assert ok and sum(sleeps) > 60  # cache kunci backend 60 dtk: lulus lebih awal = belum terbukti


def test_old_backend_without_ai_keys_is_not_a_pass():
    ok, msg = secrets_sync.wait_keys_readable(_ready(None), "https://b", SECRET, sleep=lambda _s: None)
    assert not ok and "deploy backend" in msg


# ─── setup prod: langkah baru ─────────────────────────────────────────────────

SUPA = ("SUPABASE_URL=https://abc.supabase.co\nSUPABASE_PUBLISHABLE_KEY=sb_publishable_abcdefghijklmnop\n"
        "SUPABASE_SECRET_KEY=sb_secret_abcdefghijklmnopqrstuv\nGEMINI_API_KEY=AIza" + "x" * 35 + "\n")


def _prod(root, answers, **extra):
    (root / ".env").write_text(SUPA, encoding="utf-8")
    order = []

    def act(name, code=0):
        def go(*args):
            order.append((name, *args))
            return code
        return go

    actions = prod.ProdActions(act("migrate"), act("seed"), act("deploy_backend"), act("deploy_web"),
                               act("status"), **extra)
    io = FakeIO(answers)
    rc = prod.run_prod_setup(io.ui(), wizard.Paths(root), actions, get=lambda u, h: (200, b""))
    return rc, order, io.text


def test_prod_pushes_hf_then_deploys_and_adds_ai_keys_then_proves_them(root):
    pushed = secrets_sync.SyncResult(sent=["TELEGRAM_DISPATCH_SECRET"], kept=["DATA_ENCRYPTION_KEY"])
    added = []
    rc, order, text = _prod(
        root, ["", "", "", "", "groq", "bukan", "gemini", "", "", "", ""],
        push_hf=lambda: pushed,
        push_github=lambda: secrets_sync.SyncResult(sent=["HEALTY_NOTIFICATION_CRON_SECRET"]),
        add_key=lambda p: added.append(p) or 0,
        verify_keys=lambda: (True, "semua kunci di tabel terbaca oleh backend"))
    assert rc == 0 and added == ["groq", "gemini"]
    assert [o[0] for o in order] == ["migrate", "seed", "deploy_backend", "deploy_web", "status"]
    assert "DATA_ENCRYPTION_KEY sudah ada di HF Space; tidak ditimpa" in text
    assert "Pilih gemini, groq, atau opencode" in text and "terbaca oleh backend" in text


def test_prod_stops_when_backend_cannot_read_new_keys(root):
    rc, order, text = _prod(
        root, ["", "", "", "", "groq", ""],
        push_hf=lambda: secrets_sync.SyncResult(),
        add_key=lambda p: 0,
        verify_keys=lambda: (False, "DATA_ENCRYPTION_KEY laptop BERBEDA dari secret HF Space"))
    assert rc == 1 and "deploy_web" not in [o[0] for o in order]
    assert "jangan ganti nilai di Space" in text


def test_prod_stops_before_deploy_when_hf_push_fails(root):
    rc, order, text = _prod(root, ["", "", ""],
                            push_hf=lambda: secrets_sync.SyncResult(error="hf CLI tidak tersedia"))
    assert rc == 1 and [o[0] for o in order] == ["migrate", "seed"]
    assert "Isi manual" in text


def test_prod_without_automation_still_works_as_a_guide(root):
    rc, order, text = _prod(root, [])
    assert rc == 0 and "keys add" in text and len(order) == 5


def test_every_dispatch_secret_the_backend_reads_is_listed_for_hf():
    names = {n for n, _ in prod.all_hf_pairs()}
    assert {"TELEGRAM_DISPATCH_SECRET", "WEB_PUSH_DISPATCH_SECRET", "CONSULTATION_DISPATCH_SECRET",
            "DATA_ENCRYPTION_KEY"} <= names


# ─── kunci enkripsi lokal (keys --local harus sama dengan backend Docker) ─────

def test_local_encryption_key_comes_from_compose_unless_overridden(monkeypatch):
    from bantusehat_setup import dbops
    monkeypatch.delenv("BANTUSEHAT_LOCAL_ENCRYPTION_KEY", raising=False)
    key = dbops.local_encryption_key(REPO)
    assert len(key) >= 43 and "}" not in key
    monkeypatch.setenv("BANTUSEHAT_LOCAL_ENCRYPTION_KEY", "override")
    assert dbops.local_encryption_key(REPO) == "override"


@pytest.mark.parametrize("code, body, expect", [
    (200, b'{"status":"ready"}', localenv.READY),
    (503, b'{"checks":{"supabase":true,"schema":true,"gemini":false,"ocr":true}}', localenv.READY_NO_AI),
    (503, b'{"checks":{"supabase":true,"schema":false,"gemini":false}}', localenv.WAITING),
    (503, b'{"checks":{}}', localenv.WAITING),
    (0, b"", localenv.WAITING),
    (502, b"<html>bad gateway</html>", localenv.WAITING),
])
def test_up_readiness_tolerates_missing_gemini_only(code, body, expect):
    assert localenv.up_ready_state(code, body) == expect


# ─── titik mount web dari Docker ──────────────────────────────────────────────

def test_up_precreates_web_mountpoints_owned_by_the_user(tmp_path):
    localenv.prepare_web_mountpoints(tmp_path)
    assert all((tmp_path / n).is_dir() for n in localenv.WEB_MOUNTPOINTS)
    localenv.prepare_web_mountpoints(tmp_path)  # aman diulang


def test_empty_unwritable_mountpoint_is_removed_but_full_one_is_reported(tmp_path):
    import os
    empty, full = tmp_path / ".next", tmp_path / "node_modules"
    empty.mkdir(); full.mkdir(); (full / "pkg").write_text("x")
    empty.chmod(0o555); full.chmod(0o555)
    try:
        if os.access(empty, os.W_OK):
            pytest.skip("berjalan sebagai root")
        problems = localenv.repair_web_mountpoints(tmp_path)
        assert not empty.exists()
        assert len(problems) == 1 and "sudo chown -R $USER web/node_modules" in problems[0]
    finally:
        full.chmod(0o755)


def test_empty_node_modules_folder_is_not_installed_deps(tmp_path):
    (tmp_path / "node_modules").mkdir()
    assert not localenv.web_deps_installed(tmp_path)
    (tmp_path / "node_modules" / ".bin").mkdir()
    (tmp_path / "node_modules" / ".bin" / "next").write_text("")
    assert localenv.web_deps_installed(tmp_path)


def test_dev_against_docker_supabase_uses_the_docker_encryption_key(monkeypatch):
    from bantusehat_setup import dbops
    monkeypatch.delenv("BANTUSEHAT_LOCAL_ENCRYPTION_KEY", raising=False)
    _, service = dbops.local_supabase(REPO)
    local = {"SUPABASE_URL": "http://localhost:54400", "SUPABASE_SECRET_KEY": service, "DATA_ENCRYPTION_KEY": "cloud"}
    assert localenv.dev_encryption_overrides(local, REPO)["DATA_ENCRYPTION_KEY"] == dbops.local_encryption_key(REPO)
    cloud = {"SUPABASE_URL": "https://abc.supabase.co", "SUPABASE_SECRET_KEY": "sb_secret_x"}
    assert localenv.dev_encryption_overrides(cloud, REPO) == {}
    # alamat lokal tetapi bukan stack up (kunci lain): jangan sentuh kunci enkripsi
    other = {"SUPABASE_URL": "http://localhost:54321", "SUPABASE_SECRET_KEY": "sb_secret_supabase_cli"}
    assert localenv.dev_encryption_overrides(other, REPO) == {}


def test_ports_follow_shell_then_env_file_then_default(tmp_path, monkeypatch):
    from bantusehat_setup.envfile import local_setting
    monkeypatch.delenv("BANTUSEHAT_API_PORT", raising=False)
    assert local_setting(tmp_path, "BANTUSEHAT_API_PORT", "8000") == "8000"
    (tmp_path / ".env").write_text("BANTUSEHAT_API_PORT=8123\n")
    assert local_setting(tmp_path, "BANTUSEHAT_API_PORT", "8000") == "8123"  # compose memakai .env
    monkeypatch.setenv("BANTUSEHAT_API_PORT", "8999")
    assert local_setting(tmp_path, "BANTUSEHAT_API_PORT", "8000") == "8999"


def test_local_supabase_port_from_env_file(monkeypatch, tmp_path):
    import shutil
    from bantusehat_setup import dbops
    monkeypatch.delenv("BANTUSEHAT_SUPABASE_PORT", raising=False)
    shutil.copy(REPO / "docker-compose.yml", tmp_path / "docker-compose.yml")
    (tmp_path / ".env").write_text("BANTUSEHAT_SUPABASE_PORT=54777\n")
    assert dbops.local_supabase(tmp_path)[0] == "http://localhost:54777"
