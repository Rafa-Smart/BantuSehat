"""Tes ./bantusehat db, status, doctor --live, dan setup prod. Semua jaringan dan Docker diganti tiruan."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from bantusehat_setup import dbcmd, dbops, diagnose, prod, statuscmd, wizard
from bantusehat_setup.checks import INVALID, UNKNOWN, VALID, CheckResult

REPO = Path(__file__).resolve().parents[3]
GEMINI = "AIza" + "A" * 35
SUPA_URL = "https://abcdefghijklmnopqrst.supabase.co"
SUPA_SECRET = "sb_secret_" + "s" * 30
SUPA_PUB = "sb_publishable_" + "p" * 20
DB_PASSWORD = "p@ss"  # ggignore: nilai palsu untuk tes; di URL ditulis ter-encode (%40)
DB_URL = ("postgresql://postgres.abcdefghijklmnopqrst:" + DB_PASSWORD.replace("@", "%40")
          + "@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres")


class FakeIO:
    def __init__(self, answers=()):
        self.answers, self.lines = list(answers), []

    def ui(self):
        nxt = lambda _p: self.answers.pop(0) if self.answers else ""  # noqa: E731
        return wizard.UI(out=self.lines.append, ask=nxt, ask_secret=nxt, color=False)

    @property
    def text(self):
        return "\n".join(self.lines)


@pytest.fixture()
def root(tmp_path, monkeypatch):
    (tmp_path / "scripts").mkdir()
    for name in ("seed_manifest.json", "migrations.txt"):
        shutil.copy(REPO / "scripts" / name, tmp_path / "scripts" / name)
    shutil.copy(REPO / "docker-compose.yml", tmp_path / "docker-compose.yml")
    for group in dbops.load_groups(REPO):
        for step in group["steps"]:
            (tmp_path / "scripts" / step["script"]).write_text("", encoding="utf-8")
    (tmp_path / ".env").write_text(
        f"SUPABASE_URL={SUPA_URL}\nSUPABASE_PUBLISHABLE_KEY={SUPA_PUB}\nSUPABASE_SECRET_KEY={SUPA_SECRET}\n"
        f"GEMINI_API_KEY={GEMINI}\n", encoding="utf-8")
    monkeypatch.delenv("SUPABASE_DB_URL", raising=False)
    monkeypatch.setattr(dbcmd.shutil, "which", lambda name: "/usr/bin/" + name)
    return tmp_path


def proc(code=0, out=""):
    return SimpleNamespace(returncode=code, stdout=out, stderr="")


class Runner:
    """Mencatat perintah; ``script`` memetakan awalan perintah -> kode keluar."""

    def __init__(self, script=None, plan_out=""):
        self.calls, self.script, self.plan_out = [], script or {}, plan_out

    def __call__(self, cmd, **kwargs):
        self.calls.append((cmd, kwargs))
        for key, code in self.script.items():
            if key in cmd or any(str(key) in str(part) for part in cmd):
                return proc(code, self.plan_out if "MIGRATE_MODE=plan" in cmd else "")
        return proc(0, self.plan_out if "MIGRATE_MODE=plan" in cmd else "")


def fetch_ok(count=5000, overrides=None):
    overrides = overrides or {}

    def fetch(url, headers):
        for table, result in overrides.items():
            if f"/rest/v1/{table}?" in url:
                return result
        return 206, f"*/{count}"
    return fetch


# ─── dbops ────────────────────────────────────────────────────────────────────

def test_manifest_groups_all_declare_what_to_verify():
    for group in dbops.load_groups(REPO):
        assert group["verify"], group["key"]
        for spec in group["verify"]:
            assert spec["table"] and spec["label"] and spec["min"] >= 1


def test_parse_db_url_decodes_password_and_forces_tls():
    pg = dbops.parse_db_url(DB_URL)
    assert pg["PGPASSWORD"] == DB_PASSWORD and pg["PGPORT"] == "5432" and pg["PGSSLMODE"] == "require"
    assert pg["PGUSER"] == "postgres.abcdefghijklmnopqrst"


@pytest.mark.parametrize("bad", ["", "https://x", "postgresql://u@h/db", "postgresql://u:[YOUR-PASSWORD]@h/db"])
def test_parse_db_url_rejects_incomplete_or_placeholder(bad):
    with pytest.raises(ValueError):
        dbops.parse_db_url(bad)


def test_docker_command_never_contains_the_password():
    pg = dbops.parse_db_url(DB_URL)
    cmd = dbops.docker_migrate_command(REPO, "baseline", pg, upto="migration_x.sql")
    assert DB_PASSWORD not in " ".join(cmd)
    assert "PGPASSWORD" in cmd and "MIGRATE_MODE=baseline" in cmd and "MIGRATE_BASELINE_UPTO=migration_x.sql" in cmd


def test_local_supabase_reads_public_compose_key():
    base, key = dbops.local_supabase(REPO)
    assert base == "http://localhost:54321" and key.startswith("eyJ")


@pytest.mark.parametrize("status,header,expect_count,expect_hint", [
    (206, "0-0/42", 42, ""),
    (200, "*/0", 0, ""),
    (404, "", None, "db migrate"),
    (401, "", None, "kunci ditolak"),
    (0, "", None, "tidak bisa terhubung"),
    (200, "", None, "tidak terbaca"),
])
def test_count_rows_maps_responses(status, header, expect_count, expect_hint):
    count, reason = dbops.count_rows("https://x", "k", "t", "", lambda u, h: (status, header))
    assert count == expect_count and expect_hint in reason


def test_verify_fails_when_any_table_is_empty_or_missing():
    groups = dbops.load_groups(REPO)
    ok = dbops.verify_groups(groups, "https://x", "k", fetch_ok())
    assert all(r.ok for r in ok) and len(ok) == 6
    empty = dbops.verify_groups(groups, "https://x", "k", fetch_ok(overrides={"healthcare_facilities": (200, "*/0")}))
    assert [r.table for r in empty if not r.ok] == ["healthcare_facilities"]
    absent = dbops.verify_groups(groups, "https://x", "k", fetch_ok(overrides={"screening_rules": (404, "")}))
    assert "db migrate" in next(r.detail for r in absent if not r.ok)


def test_embedding_check_uses_the_not_null_filter():
    seen = []
    dbops.verify_groups(dbops.select_groups(dbops.load_groups(REPO), "knowledge"), "https://x", "k",
                        lambda u, h: seen.append(u) or (206, "0-0/3"))
    assert any("embedding=not.is.null" in u for u in seen)


def test_missing_tables_probes_each_table_once():
    seen = []
    absent = dbops.missing_tables(dbops.load_groups(REPO), "https://x", "k",
                                  lambda u, h: seen.append(u) or ((404, "") if "screening_rules" in u else (200, "*/1")))
    assert absent == ["screening_rules"] and len(seen) == len(set(seen)) == 5


# ─── db seed / verify ─────────────────────────────────────────────────────────

def test_seed_rag_without_gemini_fails_loudly_and_runs_nothing(root):
    (root / ".env").write_text(f"SUPABASE_URL={SUPA_URL}\nSUPABASE_SECRET_KEY={SUPA_SECRET}\n")
    io, run = FakeIO(), Runner()
    rc = dbcmd.run_db(io.ui(), root, ["seed", "knowledge", "--cloud", "--yes"], python="py", run=run, fetch=fetch_ok())
    assert rc == 1 and not run.calls
    assert "GEMINI_API_KEY" in io.text and "bukan dilewati" not in io.text


def test_seed_group_without_gemini_still_works(root):
    (root / ".env").write_text(f"SUPABASE_URL={SUPA_URL}\nSUPABASE_SECRET_KEY={SUPA_SECRET}\n")
    io, run = FakeIO(), Runner()
    rc = dbcmd.run_db(io.ui(), root, ["seed", "screening", "--cloud", "--yes"], python="py", run=run, fetch=fetch_ok())
    assert rc == 0 and len(run.calls) == 1 and "sync_screening_to_supabase.py" in run.calls[0][0][1]


def test_cloud_seed_asks_before_writing_and_shows_the_host(root):
    io, run = FakeIO(["n"]), Runner()
    rc = dbcmd.run_db(io.ui(), root, ["seed", "--cloud"], python="py", run=run, fetch=fetch_ok())
    assert rc == 1 and not run.calls and "abcdefghijklmnopqrst.supabase.co" in io.text


def test_cloud_seed_refuses_when_migrations_are_missing(root):
    io, run = FakeIO(), Runner()
    rc = dbcmd.run_db(io.ui(), root, ["seed", "--cloud", "--yes"], python="py", run=run,
                      fetch=fetch_ok(overrides={"medical_knowledge": (404, "")}))
    assert rc == 1 and not run.calls and "db migrate --cloud" in io.text


def test_cloud_seed_runs_every_step_then_verifies_counts(root):
    io, run = FakeIO(), Runner()
    rc = dbcmd.run_db(io.ui(), root, ["seed", "--cloud", "--yes"], python="py", run=run, fetch=fetch_ok())
    steps = sum(len(g["steps"]) for g in dbops.load_groups(REPO))
    assert rc == 0 and len(run.calls) == steps
    assert "Semua data seed terverifikasi" in io.text


def test_seeder_failure_fails_the_command_but_provenance_hold_does_not(root):
    io = FakeIO()
    failing = Runner({"seed_healthcare_facilities.py": 1})
    assert dbcmd.run_db(io.ui(), root, ["seed", "facilities", "--cloud", "--yes"], python="py",
                        run=failing, fetch=fetch_ok()) == 1
    held = Runner({"seed_healthcare_facilities.py": 2})
    assert dbcmd.run_db(FakeIO().ui(), root, ["seed", "facilities", "--cloud", "--yes"], python="py",
                        run=held, fetch=fetch_ok()) == 0


def test_seed_succeeds_only_if_counts_pass(root):
    io = FakeIO()
    rc = dbcmd.run_db(io.ui(), root, ["seed", "facilities", "--cloud", "--yes"], python="py", run=Runner(),
                      fetch=fetch_ok(overrides={"healthcare_facilities": (200, "*/0")}))
    assert rc == 1 and "hanya 0 baris" in io.text


def test_local_seed_uses_compose_and_force_clears_fingerprints(root):
    run = Runner()
    dbcmd.run_db(FakeIO().ui(), root, ["seed", "--force"], python="py", run=run, fetch=fetch_ok())
    cmd = run.calls[0][0]
    assert cmd[:5] == ["docker", "compose", "run", "--rm", "-T"] and "rm -f /state/*.sha" in cmd[-1]


# ─── db migrate ───────────────────────────────────────────────────────────────

PLAN = "• akan dijalankan: migration_a.sql\n• akan dijalankan: migration_b.sql\n✓ Rencana"


def test_cloud_migrate_shows_plan_asks_then_applies_without_leaking_password(root, monkeypatch):
    monkeypatch.setenv("SUPABASE_DB_URL", DB_URL)
    io, run = FakeIO(["y"]), Runner(plan_out=PLAN)
    rc = dbcmd.run_db(io.ui(), root, ["migrate", "--cloud"], python="py", run=run)
    modes = [next(p for p in c if str(p).startswith("MIGRATE_MODE=")) for c, _ in run.calls]
    assert rc == 0 and modes == ["MIGRATE_MODE=plan", "MIGRATE_MODE=apply"]
    assert DB_PASSWORD not in " ".join(" ".join(c) for c, _ in run.calls)
    assert run.calls[1][1]["env"]["PGPASSWORD"] == DB_PASSWORD
    assert "aws-0-ap-southeast-1.pooler.supabase.com" in io.text


def test_cloud_migrate_declined_does_not_apply(root, monkeypatch):
    monkeypatch.setenv("SUPABASE_DB_URL", DB_URL)
    run = Runner(plan_out=PLAN)
    rc = dbcmd.run_db(FakeIO(["n"]).ui(), root, ["migrate", "--cloud"], python="py", run=run)
    assert rc == 1 and len(run.calls) == 1


def test_cloud_migrate_up_to_date_does_nothing(root, monkeypatch):
    monkeypatch.setenv("SUPABASE_DB_URL", DB_URL)
    run = Runner(plan_out="✓ Rencana: 0 migrasi akan dijalankan, 34 sudah ada.")
    assert dbcmd.run_db(FakeIO().ui(), root, ["migrate", "--cloud"], python="py", run=run) == 0
    assert len(run.calls) == 1


def test_existing_database_goes_through_baseline_then_applies_only_the_rest(root, monkeypatch):
    monkeypatch.setenv("SUPABASE_DB_URL", DB_URL)
    last_applied = dbops.migration_names(root)[-2]
    state = {"plans": 0}

    def run(cmd, **kw):
        mode = next(p for p in cmd if str(p).startswith("MIGRATE_MODE=")).split("=")[1]
        if mode == "plan":
            state["plans"] += 1
            return proc(3 if state["plans"] == 1 else 0, "guard" if state["plans"] == 1 else PLAN)
        return proc(0)
    calls = []
    io = FakeIO([last_applied, "y", "y"])
    rc = dbcmd.run_db(io.ui(), root, ["migrate", "--cloud"], python="py",
                      run=lambda c, **k: calls.append(c) or run(c, **k))
    modes = [next(p for p in c if str(p).startswith("MIGRATE_MODE=")) for c in calls]
    assert rc == 0 and modes == ["MIGRATE_MODE=plan", "MIGRATE_MODE=baseline", "MIGRATE_MODE=plan", "MIGRATE_MODE=apply"]
    assert f"MIGRATE_BASELINE_UPTO={last_applied}" in calls[1]


def test_baseline_rejects_an_unknown_boundary_and_never_guesses_with_yes(root, monkeypatch):
    monkeypatch.setenv("SUPABASE_DB_URL", DB_URL)
    guard = lambda c, **k: proc(3, "guard")  # noqa: E731
    assert dbcmd.run_db(FakeIO(["bukan_ada.sql"]).ui(), root, ["migrate", "--cloud"], python="py", run=guard) == 1
    assert dbcmd.run_db(FakeIO().ui(), root, ["migrate", "--cloud", "--yes"], python="py", run=guard) == 1


# ─── diagnose / doctor --live ────────────────────────────────────────────────

def test_auto_gaps_reports_every_missing_internal_key():
    gaps = diagnose.auto_gaps({})
    assert {"DATA_ENCRYPTION_KEY", "TELEGRAM_DISPATCH_SECRET", "WEB_PUSH_VAPID_PUBLIC_KEY"} <= set(gaps)
    full = {k: "x" * 20 for k in gaps}
    assert diagnose.auto_gaps(full) == []


def test_template_gaps_lists_keys_missing_from_env():
    assert diagnose.template_gaps({"A": "1"}, {"A": "", "B": "", "C": ""}) == ["B", "C"]


def test_live_results_tests_only_filled_services():
    env = {"GEMINI_API_KEY": GEMINI}
    seen = []
    results = diagnose.live_results(env, lambda url, headers: seen.append(url) or (200, b""))
    assert [svc.key for svc, _ in results] == ["gemini"] and "googleapis" in seen[0]
    rejected = diagnose.live_results(env, lambda u, h: (403, b""))
    assert rejected[0][1].status == INVALID


def _webhook(url="", error="", code=200):
    body = json.dumps({"result": {"url": url, "last_error_message": error, "pending_update_count": 2}}).encode()
    return lambda u, h: (code, body)


def test_webhook_state_cases():
    want = "https://b.example/api/v1/telegram/webhook"
    assert diagnose.webhook_state("t", want, _webhook(want)).status == VALID
    assert diagnose.webhook_state("t", want, _webhook("")).status == INVALID
    assert diagnose.webhook_state("t", want, _webhook("https://other")).status == INVALID
    assert diagnose.webhook_state("t", want, _webhook(want, error="Bad Gateway")).status == INVALID
    assert diagnose.webhook_state("t", want, _webhook(code=401)).status == INVALID
    assert diagnose.webhook_state("t", want, lambda u, h: (0, b"")).status == UNKNOWN


def test_missing_github_secrets():
    listing = "HEALTY_BACKEND_URL\tUpdated 2026-12-01\nOTHER\tx\n"
    assert diagnose.missing_github_secrets(listing) == [
        "HEALTY_NOTIFICATION_CRON_SECRET", "HEALTY_WEB_PUSH_DISPATCH_SECRET", "HEALTY_CONSULTATION_DISPATCH_SECRET"]


# ─── status ───────────────────────────────────────────────────────────────────

BACKEND = diagnose.DEFAULT_BACKEND_URL


def prod_get(overrides=None):
    table = {f"{BACKEND}/api/v1/health": (200, b""), f"{BACKEND}/api/v1/ready": (200, b""),
             f"{SUPA_URL}/rest/v1/": (200, b"")}
    table.update(overrides or {})
    return lambda url, headers: table.get(url, (0, b""))


def gh_run(listing):
    return lambda cmd, **kw: proc(0, listing)


def status(root, args, get, run=None, sleep=lambda s: None, gh=True, monkeypatch=None):
    io = FakeIO()
    if monkeypatch:
        monkeypatch.setattr(statuscmd.shutil, "which", lambda n: "/usr/bin/gh" if gh else None)
    rc = statuscmd.run_status(io.ui(), root, args, get=get, run=run or gh_run(
        "HEALTY_NOTIFICATION_CRON_SECRET\nHEALTY_WEB_PUSH_DISPATCH_SECRET\n"
        "HEALTY_CONSULTATION_DISPATCH_SECRET\nHEALTY_BACKEND_URL\n"), sleep=sleep)
    return rc, io.text


def test_prod_status_healthy(root, monkeypatch):
    rc, text = status(root, ["--prod"], prod_get(), monkeypatch=monkeypatch)
    assert rc == 0 and "Produksi tampak sehat" in text


def test_prod_status_fails_when_ready_is_not_200(root, monkeypatch):
    rc, text = status(root, ["--prod"], prod_get({f"{BACKEND}/api/v1/ready": (503, b"")}), monkeypatch=monkeypatch)
    assert rc == 1 and "/ready membalas HTTP 503" in text


def test_prod_status_fails_when_cron_secrets_missing(root, monkeypatch):
    rc, text = status(root, ["--prod"], prod_get(), run=gh_run("OTHER\n"), monkeypatch=monkeypatch)
    assert rc == 1 and "HEALTY_NOTIFICATION_CRON_SECRET" in text


def test_prod_status_flags_telegram_webhook_pointing_elsewhere(root, monkeypatch):
    with (root / ".env").open("a") as fh:
        fh.write("TELEGRAM_BOT_TOKEN=123456789:" + "T" * 35 + "\n")
    tg = "https://api.telegram.org/bot123456789:" + "T" * 35 + "/getWebhookInfo"
    body = json.dumps({"result": {"url": "https://old.example/hook"}}).encode()
    rc, text = status(root, ["--prod"], prod_get({tg: (200, body)}), monkeypatch=monkeypatch)
    assert rc == 1 and "old.example" in text


def test_sleeping_backend_fails_fast_but_wake_retries(root, monkeypatch):
    dead = prod_get({f"{BACKEND}/api/v1/health": (0, b"")})
    rc, text = status(root, ["--prod"], dead, monkeypatch=monkeypatch)
    assert rc == 1 and "--wake" in text
    sleeps = []
    rc, _ = status(root, ["--wake"], dead, sleep=sleeps.append, monkeypatch=monkeypatch)
    assert rc == 1 and len(sleeps) == statuscmd.WAKE_TRIES - 1


def _local_status(get, port_open):
    io = FakeIO([])
    rc = statuscmd.run_status(io.ui(), Path("."), [], get=get, port_open=port_open)
    return rc, io.text


def test_local_status_reports_nothing_running():
    rc, text = _local_status(lambda u, h: (0, b""), lambda p: False)
    assert rc == 0 and "./bantusehat up" in text


def test_local_status_backend_without_gemini_is_ready_and_web_is_a_port_check():
    no_ai = b'{"checks":{"supabase":true,"schema":true,"gemini":false}}'
    get = lambda u, h: (503, no_ai) if "/ready" in u else (200, b"")  # noqa: E731
    _, text = _local_status(get, lambda p: True)
    assert "siap tanpa AI" in text and "Web                  berjalan" in text
    _, text = _local_status(lambda u, h: (503, b'{"checks":{"schema":false}}') if "/ready" in u else (200, b""),
                            lambda p: False)
    assert "belum siap" in text and "logs backend" in text


# ─── setup prod ───────────────────────────────────────────────────────────────

class Recorder:
    def __init__(self, fail_at=None):
        self.order, self.fail_at = [], fail_at

    def action(self, name):
        def go():
            self.order.append(name)
            return 1 if name == self.fail_at else 0
        return go

    def actions(self):
        return prod.ProdActions(*(self.action(n) for n in
                                  ("migrate", "seed", "deploy_backend", "deploy_web", "status")))


def prod_run(root, answers, rec, interactive=True, get=lambda u, h: (200, b"")):
    io = FakeIO(answers)
    rc = prod.run_prod_setup(io.ui(), wizard.Paths(root), rec.actions(), get=get, interactive=interactive)
    return rc, io.text


def test_prod_setup_needs_a_terminal(root):
    rc, _ = prod_run(root, [], Recorder(), interactive=False)
    assert rc == 1


def test_prod_setup_stops_when_supabase_is_not_configured(root):
    (root / ".env").write_text("GEMINI_API_KEY=" + GEMINI + "\n")
    rec = Recorder()
    rc, text = prod_run(root, [], rec)
    assert rc == 1 and not rec.order and "setup supabase" in text


def test_prod_setup_runs_all_steps_in_order(root):
    rec = Recorder()
    rc, text = prod_run(root, [], rec)
    assert rc == 0 and rec.order == ["migrate", "seed", "deploy_backend", "deploy_web", "status"]
    assert "DATA_ENCRYPTION_KEY" in text and "HEALTY_NOTIFICATION_CRON_SECRET" in text


def test_prod_setup_stops_at_the_failed_step(root):
    rec = Recorder(fail_at="migrate")
    rc, text = prod_run(root, [], rec)
    assert rc == 1 and rec.order == ["migrate"] and "aman diulang" in text


def test_prod_setup_lets_you_skip_a_step(root):
    rec = Recorder()
    rc, _ = prod_run(root, ["n", "n"], rec)  # lewati migrasi dan seed
    assert rc == 0 and rec.order == ["deploy_backend", "deploy_web", "status"]


def test_prod_setup_refuses_to_continue_without_gemini_unless_confirmed(root):
    (root / ".env").write_text(f"SUPABASE_URL={SUPA_URL}\nSUPABASE_PUBLISHABLE_KEY={SUPA_PUB}\n"
                               f"SUPABASE_SECRET_KEY={SUPA_SECRET}\n")
    rec = Recorder()
    rc, _ = prod_run(root, [], rec)  # Enter = tidak lanjut tanpa Gemini
    assert rc == 1 and not rec.order


def test_prod_secret_lists_never_drift_from_templates_and_deploy_script():
    names = {n for group in prod.HF_SECRETS.values() for n, _, _ in group}
    template = set(wizard.read_env(REPO / ".env.example"))
    assert {src for group in prod.HF_SECRETS.values() for _, src, _ in group} <= template
    assert {"DATA_ENCRYPTION_KEY", "TELEGRAM_BOT_TOKEN", "WEB_PUSH_VAPID_PRIVATE_KEY"} <= names
    script = (REPO / "deploy" / "huggingface" / "push_to_hf.sh").read_text(encoding="utf-8")
    assert "setup prod" in script and "SUPABASE_SECRET_KEY" not in script
    assert {n for n, _, _ in prod.GITHUB_SECRETS} == set(diagnose.GITHUB_SECRETS)


# ─── Groq: beberapa kunci dalam satu variabel ────────────────────────────────

K1, K2 = "gsk_" + "a" * 40, "gsk_" + "b" * 40


def _groq(codes):
    seen = []

    def get(url, headers):
        key = headers["Authorization"].removeprefix("Bearer ")
        seen.append(key)
        return codes[key], b""
    return get, seen


def test_groq_check_tests_each_key_separately_not_the_joined_string():
    from bantusehat_setup import checks
    get, seen = _groq({K1: 200, K2: 200})
    result = checks.check_groq({"GROQ_API_KEY": f"{K1},{K2}"}, get)
    assert seen == [K1, K2] and result.status == VALID and "2 kunci aktif" in result.detail


def test_groq_check_reports_a_single_dead_key_without_failing_the_working_one():
    from bantusehat_setup import checks
    get, _ = _groq({K1: 200, K2: 401})
    result = checks.check_groq({"GROQ_API_KEY": f"{K1}\n{K2}"}, get)
    assert result.status == UNKNOWN and "1 dari 2" in result.detail and "ke-2" in result.detail
    assert K2 not in result.detail


def test_groq_check_is_invalid_only_when_every_key_is_rejected():
    from bantusehat_setup import checks
    get, _ = _groq({K1: 401, K2: 403})
    assert checks.check_groq({"GROQ_API_KEY": f"{K1},{K2}"}, get).status == INVALID


def test_setup_accepts_several_groq_keys_in_one_answer():
    import re
    from bantusehat_setup.catalog import find_service
    pattern = find_service("groq").fields[0].pattern
    assert re.fullmatch(pattern, K1) and re.fullmatch(pattern, f"{K1},{K2}") and re.fullmatch(pattern, f"{K1}, {K2}")
    assert not re.fullmatch(pattern, f"{K1},nonsense")


def test_local_seed_all_without_gemini_skips_rag_and_verifies_only_the_rest(root, monkeypatch):
    (root / ".env").write_text("")
    monkeypatch.setattr(dbcmd, "_docker_ok", lambda ui: True)
    io, run = FakeIO(), Runner()
    verified = []
    monkeypatch.setattr(dbcmd, "_verify", lambda ui, r, env, cloud, groups, fetch: verified.extend(groups) or 0)
    rc = dbcmd.run_db(io.ui(), root, ["seed"], python="py", run=run, fetch=fetch_ok())
    assert rc == 0 and "dilewati" in io.text
    assert verified and not any(g.get("needs_gemini") for g in verified)


def test_cloud_seed_all_without_gemini_is_still_refused(root):
    (root / ".env").write_text(f"SUPABASE_URL={SUPA_URL}\nSUPABASE_SECRET_KEY={SUPA_SECRET}\n")
    io, run = FakeIO(), Runner()
    rc = dbcmd.run_db(io.ui(), root, ["seed", "--cloud", "--yes"], python="py", run=run, fetch=fetch_ok())
    assert rc == 1 and not run.calls
