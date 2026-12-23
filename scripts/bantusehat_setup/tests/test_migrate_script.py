"""Tes docker/migrate.sh dengan psql palsu: mode plan/apply/baseline dan pengaman database berisi."""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import textwrap
from pathlib import Path

import pytest

SCRIPT = Path(__file__).resolve().parents[3] / "docker" / "migrate.sh"

FAKE_PSQL = textwrap.dedent('''\
    #!/usr/bin/env python3
    import json, os, re, sys
    path = os.environ["FAKE_DB"]
    db = json.load(open(path))
    args = sys.argv[1:]
    sql = ""
    if "-c" in args:
        sql = args[args.index("-c") + 1]
    elif "-f" in args:
        db["ran"].append(os.path.basename(args[args.index("-f") + 1]))
    else:
        sql = sys.stdin.read()
    out = ""
    low = sql.lower()
    if "to_regclass" in low:
        out = "t" if db["ledger"] else "f"
    elif "create schema" in low:
        db["ledger"] = True
    elif "from pg_tables" in low:
        out = str(db["tables"])
    elif "select count(*) from bantusehat_meta" in low:
        out = str(len(db["rows"]))
    elif "select checksum" in low:
        out = db["rows"].get(re.search(r"filename = '([^']+)'", sql).group(1), "")
    elif "insert into bantusehat_meta" in low:
        m = re.search(r"values \\('([^']+)', '([^']+)'\\)", sql)
        db["rows"][m.group(1)] = m.group(2)
    json.dump(db, open(path, "w"))
    if out:
        print(out)
''')

FILES = ("migration_a.sql", "migration_b.sql", "migration_c.sql")


@pytest.fixture()
def sandbox(tmp_path):
    repo = tmp_path / "repo"
    (repo / "scripts").mkdir(parents=True)
    for name in FILES:
        (repo / "scripts" / name).write_text(f"-- {name}\n", encoding="utf-8")
    (repo / "scripts" / "migrations.txt").write_text("\n".join(FILES) + "\n", encoding="utf-8")
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    psql = bin_dir / "psql"
    psql.write_text(FAKE_PSQL, encoding="utf-8")
    psql.chmod(0o755)
    db_file = tmp_path / "db.json"
    db_file.write_text(json.dumps({"ledger": False, "rows": {}, "tables": 0, "ran": []}))

    def run(mode="apply", guard=False, upto=""):
        env = {**os.environ, "PATH": f"{bin_dir}:{os.environ['PATH']}", "FAKE_DB": str(db_file),
               "REPO_DIR": str(repo), "MIGRATE_MODE": mode}
        if guard:
            env["MIGRATE_GUARD_EXISTING"] = "1"
        if upto:
            env["MIGRATE_BASELINE_UPTO"] = upto
        return subprocess.run(["sh", str(SCRIPT)], env=env, capture_output=True, text=True)

    def state():
        return json.loads(db_file.read_text())

    def set_state(**kw):
        db_file.write_text(json.dumps({**state(), **kw}))

    return run, state, set_state, repo


def test_apply_runs_every_file_once_in_order_and_is_repeatable(sandbox):
    run, state, _, _ = sandbox
    first = run()
    assert first.returncode == 0, first.stdout + first.stderr
    assert state()["ran"] == list(FILES)
    assert "3 baru dijalankan" in first.stdout
    again = run()
    assert again.returncode == 0
    assert state()["ran"] == list(FILES)  # tidak dijalankan ulang
    assert "0 baru dijalankan, 3 sudah ada" in again.stdout


def test_plan_lists_pending_and_changes_nothing(sandbox):
    run, state, _, _ = sandbox
    result = run("plan")
    assert result.returncode == 0
    assert result.stdout.count("• akan dijalankan:") == 3
    assert state() == {"ledger": False, "rows": {}, "tables": 0, "ran": []}


def test_changed_file_after_apply_is_warned_not_rerun(sandbox):
    run, state, _, repo = sandbox
    run()
    (repo / "scripts" / "migration_b.sql").write_text("-- diubah\n", encoding="utf-8")
    result = run()
    assert "berubah setelah dijalankan" in result.stdout
    assert state()["ran"].count("migration_b.sql") == 1


def test_guard_refuses_apply_and_plan_on_database_that_already_has_tables(sandbox):
    run, state, set_state, _ = sandbox
    set_state(tables=12)
    for mode in ("apply", "plan"):
        result = run(mode, guard=True)
        assert result.returncode == 3, mode
        assert "belum punya catatan migrasi" in result.stdout
    assert state()["ran"] == []


def test_without_guard_local_stack_behaviour_is_unchanged(sandbox):
    run, state, set_state, _ = sandbox
    set_state(tables=12)  # mis. percobaan lokal yang gagal di tengah
    assert run("apply", guard=False).returncode == 0
    assert state()["ran"] == list(FILES)


def test_baseline_records_up_to_the_given_file_without_running_anything(sandbox):
    run, state, set_state, repo = sandbox
    set_state(tables=12)
    result = run("baseline", guard=True, upto="migration_b.sql")
    assert result.returncode == 0, result.stdout + result.stderr
    assert sorted(state()["rows"]) == ["migration_a.sql", "migration_b.sql"]
    assert state()["ran"] == []
    assert state()["rows"]["migration_a.sql"] == hashlib.sha256(b"-- migration_a.sql\n").hexdigest()
    # setelah baseline, guard tidak lagi menolak dan hanya sisanya yang dijalankan
    rest = run("apply", guard=True)
    assert rest.returncode == 0, rest.stdout
    assert state()["ran"] == ["migration_c.sql"]


def test_baseline_with_unknown_boundary_fails(sandbox):
    run, _, _, _ = sandbox
    result = run("baseline", upto="migration_zzz.sql")
    assert result.returncode == 1
    assert "tidak ada di manifest" in result.stdout


def test_unknown_mode_is_rejected(sandbox):
    run, _, _, _ = sandbox
    result = run("destroy")
    assert result.returncode == 1
    assert "MIGRATE_MODE tidak dikenal" in result.stdout
