"""Tes panduan ./bantusehat setup. Jalankan: .venv/bin/python -m pytest scripts/bantusehat_setup/tests -q"""
from __future__ import annotations

import base64
import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from bantusehat_setup import autogen, checks, wizard
from bantusehat_setup.catalog import SERVICES, find_service
from bantusehat_setup.envfile import is_placeholder, read_env, update_env

GEMINI = "AIza" + "A" * 35
GROQ = "gsk_" + "b" * 40
SUPA_URL = "https://abcdefghijklmnopqrst.supabase.co"
SUPA_PUB = "sb_publishable_" + "p" * 20
SUPA_SECRET = "sb_secret_" + "s" * 30
TELEGRAM = "123456789:" + "T" * 35


class FakeIO:
    """Masukan terjadwal untuk ask() dan ask_secret(); semua keluaran dicatat."""

    def __init__(self, answers):
        self.answers = list(answers)
        self.lines: list[str] = []
        self.prompts: list[str] = []

    def _next(self, prompt):
        self.prompts.append(prompt)
        return self.answers.pop(0) if self.answers else ""

    def ui(self):
        return wizard.UI(out=self.lines.append, ask=self._next, ask_secret=self._next, color=False)

    @property
    def text(self):
        return "\n".join(self.lines + self.prompts)


def fake_get(code=200, body=b"{}"):
    calls = []

    def get(url, headers):
        calls.append((url, headers))
        return code, body

    get.calls = calls
    return get


@pytest.fixture
def root(tmp_path):
    repo = Path(__file__).resolve().parents[3]
    (tmp_path / "web").mkdir()
    (tmp_path / ".env.example").write_text((repo / ".env.example").read_text(encoding="utf-8"), encoding="utf-8")
    (tmp_path / "web" / ".env.example").write_text(
        (repo / "web" / ".env.example").read_text(encoding="utf-8"), encoding="utf-8")
    return tmp_path


# ─── envfile ──────────────────────────────────────────────────────────────────

def test_real_supabase_keys_are_not_placeholders():
    # Bug lama: prefix sb_publishable_/sb_secret_ dianggap "belum diisi".
    assert not is_placeholder(SUPA_PUB)
    assert not is_placeholder(SUPA_SECRET)
    for template in ("sb_publishable_replace-me", "sb_secret_replace-me", "AIzaSy...",
                     "https://your-project-id.supabase.co", "", "   "):
        assert is_placeholder(template)


def test_update_env_keeps_comments_replaces_duplicates_and_appends(tmp_path):
    env = tmp_path / ".env"
    env.write_text("# komentar\nA=1\nB=2\nA=3\n", encoding="utf-8")
    update_env(env, {"A": "x", "C": "y"})
    lines = env.read_text(encoding="utf-8").splitlines()
    assert lines[:4] == ["# komentar", "A=x", "B=2", "A=x"]
    assert lines[-1] == "C=y"
    assert read_env(env) == {"A": "x", "B": "2", "C": "y"}


def test_update_env_rejects_newlines(tmp_path):
    with pytest.raises(ValueError):
        update_env(tmp_path / ".env", {"A": "baris1\nbaris2"})


# ─── autogen ──────────────────────────────────────────────────────────────────

def test_autogen_never_overwrites_existing_encryption_key():
    values, _ = autogen.generate_missing({"DATA_ENCRYPTION_KEY": "kunci-lama"}, None)
    assert "DATA_ENCRYPTION_KEY" not in values
    values, _ = autogen.generate_missing({"DATA_ENCRYPTION_KEYS": '{"v1": "x"}'}, None)
    assert "DATA_ENCRYPTION_KEY" not in values


def test_autogen_fills_empty_values(monkeypatch):
    monkeypatch.setattr(autogen, "_vapid_pair_openssl", lambda: None)  # tanpa openssl & .venv
    values, notes = autogen.generate_missing({}, None)
    assert len(base64.urlsafe_b64decode(values["DATA_ENCRYPTION_KEY"])) == 32
    for key in ("TELEGRAM_DISPATCH_SECRET", "WEB_PUSH_DISPATCH_SECRET",
                "CONSULTATION_DISPATCH_SECRET", "TELEGRAM_WEBHOOK_SECRET_TOKEN"):
        assert len(values[key]) >= 40
    assert values["GEMINI_MODEL"] == autogen.DEFAULT_GEMINI_MODEL
    assert any("VAPID" in n for n in notes)  # tanpa .venv, VAPID ditunda


def test_autogen_vapid_pair_is_accepted_by_pywebpush():
    py_vapid = pytest.importorskip("py_vapid")
    values, _ = autogen.generate_missing({}, Path(sys.executable))
    vapid = py_vapid.Vapid.from_string(private_key=values["WEB_PUSH_VAPID_PRIVATE_KEY"])
    assert vapid.public_key is not None
    assert len(base64.urlsafe_b64decode(values["WEB_PUSH_VAPID_PUBLIC_KEY"] + "==")) == 65


# ─── checks ───────────────────────────────────────────────────────────────────

def test_gemini_key_goes_in_header_not_url():
    get = fake_get(200)
    assert checks.check_gemini({"GEMINI_API_KEY": GEMINI}, get).status == checks.VALID
    url, headers = get.calls[0]
    assert GEMINI not in url and headers["x-goog-api-key"] == GEMINI


def test_check_classifies_rejection_and_offline():
    assert checks.check_groq({"GROQ_API_KEY": GROQ}, fake_get(401)).status == checks.INVALID
    assert checks.check_groq({"GROQ_API_KEY": GROQ}, fake_get(0)).status == checks.UNKNOWN


def test_telegram_check_extracts_bot_username():
    body = json.dumps({"ok": True, "result": {"username": "BantuSehatDevBot"}}).encode()
    result = checks.check_telegram({"TELEGRAM_BOT_TOKEN": TELEGRAM}, fake_get(200, body))
    assert result.extra == {"TELEGRAM_BOT_USERNAME": "BantuSehatDevBot"}


# ─── alur wizard ──────────────────────────────────────────────────────────────

def test_catalog_patterns_accept_their_examples_shape():
    assert find_service("GEMINI").key == "gemini"
    assert find_service("tidak-ada") is None
    assert len({s.key for s in SERVICES}) == len(SERVICES)


def test_enter_skips_every_service_and_summary_lists_them(root):
    io = FakeIO([])  # semua jawaban kosong = Enter
    code = wizard.run_setup(root, ["--tanpa-install"], ui=io.ui(), get=fake_get(), interactive=True)
    assert code == 0
    env = read_env(root / ".env")
    assert len(base64.urlsafe_b64decode(env["DATA_ENCRYPTION_KEY"])) == 32
    assert is_placeholder(env.get("GEMINI_API_KEY"))
    assert "./bantusehat setup gemini" in io.text
    # Enter pada menu = jalur Docker: Supabase cloud tidak ditanyakan.
    assert env["BANTUSEHAT_MODE"] == "docker"
    assert "Langkah 4 dari 8" in io.text
    assert "  Project URL: " not in io.prompts and "penyimpanan) · WAJIB" not in io.text


def test_full_flow_saves_keys_mirrors_web_and_never_prints_secrets(root):
    answers = [
        SUPA_URL + "/", SUPA_PUB, SUPA_SECRET,   # supabase (slash akhir dibuang)
        "salah-format", GEMINI,                  # gemini: sekali salah, lalu benar
        GROQ,                                    # groq
        "",                                      # daily dilewati
        "",                                      # telegram dilewati
        "",                                      # google dilewati
    ]
    io = FakeIO(answers)
    wizard.run_setup(root, ["cloud", "--tanpa-install"], ui=io.ui(), get=fake_get(200), interactive=True)

    env = read_env(root / ".env")
    assert env["BANTUSEHAT_MODE"] == "cloud" and "  Project URL: " in io.prompts
    assert env["SUPABASE_URL"] == SUPA_URL
    assert env["GEMINI_API_KEY"] == GEMINI and env["GROQ_API_KEY"] == GROQ
    web = read_env(root / "web" / ".env.local")
    assert web["SUPABASE_URL"] == SUPA_URL == web["NEXT_PUBLIC_SUPABASE_URL"]
    assert web["SUPABASE_PUBLISHABLE_KEY"] == SUPA_PUB
    assert "SUPABASE_SECRET_KEY" not in web  # secret backend tidak boleh ke web
    assert "Format tidak sesuai" in io.text
    printed = "\n".join(io.lines)
    for secret in (SUPA_SECRET, GEMINI, GROQ, env["DATA_ENCRYPTION_KEY"]):
        assert secret not in printed


def test_rejected_key_can_be_retried_or_left_unsaved(root):
    (root / ".env").write_text((root / ".env.example").read_text(encoding="utf-8"), encoding="utf-8")
    paths = wizard.Paths(root)
    svc = find_service("groq")
    io = FakeIO([GROQ, "n"])  # ditolak penyedia, lalu tidak mau coba lagi
    assert wizard.run_service(io.ui(), paths, svc, get=fake_get(401)) == wizard.SKIPPED
    assert not read_env(root / ".env").get("GROQ_API_KEY")


def test_offline_check_still_saves_with_warning(root):
    (root / ".env").write_text("", encoding="utf-8")
    io = FakeIO([GROQ])
    status = wizard.run_service(io.ui(), wizard.Paths(root), find_service("groq"), get=fake_get(0))
    assert status == wizard.ACTIVE
    assert read_env(root / ".env")["GROQ_API_KEY"] == GROQ
    assert "offline" in io.text


def test_filled_service_is_kept_unless_user_wants_to_replace(root):
    (root / ".env").write_text(f"GROQ_API_KEY={GROQ}\n", encoding="utf-8")
    io = FakeIO([""])  # "Ganti? [y/N]" -> Enter = tidak
    get = fake_get()
    status = wizard.run_service(io.ui(), wizard.Paths(root), find_service("groq"), get=get)
    assert status == wizard.ACTIVE and not get.calls
    assert GROQ not in "\n".join(io.lines)


def test_eof_is_treated_as_skip_instead_of_crashing(root):
    def eof(_prompt):
        raise EOFError

    ui = wizard.UI(out=lambda _l: None, ask=eof, ask_secret=eof, color=False)
    assert wizard.run_setup(root, ["--tanpa-install"], ui=ui, get=fake_get(), interactive=True) == 0


def test_non_interactive_mode_asks_nothing(root):
    io = FakeIO([])
    assert wizard.run_setup(root, ["--yes", "--tanpa-install"], ui=io.ui(), get=fake_get()) == 0
    assert io.prompts == []
    assert (root / ".env").exists() and (root / "web" / ".env.local").exists()


def test_status_without_chosen_mode_defaults_to_local_and_flags_nothing_missing(root):
    (root / ".env").write_text("", encoding="utf-8")
    io = FakeIO([])
    assert wizard.run_setup(root, ["status"], ui=io.ui()) == 0
    assert not any("belum" in line and "Supabase" in line for line in io.lines)
    assert not any("belum bisa dipakai penuh" in line for line in io.lines)


def test_status_exits_nonzero_until_required_service_is_filled(root):
    (root / ".env").write_text("BANTUSEHAT_MODE=cloud\n", encoding="utf-8")
    assert wizard.run_setup(root, ["status"], ui=FakeIO([]).ui()) == 1
    update_env(root / ".env", {"SUPABASE_URL": SUPA_URL, "SUPABASE_PUBLISHABLE_KEY": SUPA_PUB,
                               "SUPABASE_SECRET_KEY": SUPA_SECRET})
    assert wizard.run_setup(root, ["status"], ui=FakeIO([]).ui()) == 0


# ─── jalur A/B/C ──────────────────────────────────────────────────────────────

def test_menu_choice_three_hands_over_to_setup_prod_without_touching_files(root):
    io = FakeIO(["3"])
    assert wizard.run_setup(root, ["--tanpa-install"], ui=io.ui(), get=fake_get(), interactive=True) == wizard.GO_PROD
    assert not (root / ".env").exists()


def test_menu_retries_on_junk_then_falls_back_to_default(root):
    io = FakeIO(["9", "x", "abc"])
    assert wizard.choose_mode(io.ui(), {}) == wizard.MODE_DOCKER
    assert io.text.count("Ketik 1, 2, atau 3") == 3


def test_menu_defaults_to_cloud_when_env_already_points_at_cloud_supabase():
    assert wizard._default_mode({"SUPABASE_URL": SUPA_URL}) == wizard.MODE_CLOUD
    assert wizard._default_mode({"SUPABASE_URL": "http://localhost:54321"}) == wizard.MODE_DOCKER
    assert wizard._default_mode({"SUPABASE_URL": SUPA_URL, "BANTUSEHAT_MODE": "docker"}) == wizard.MODE_DOCKER


def test_local_alias_is_docker_and_never_asks_for_supabase(root):
    io = FakeIO([])
    wizard.run_setup(root, ["local", "--tanpa-install"], ui=io.ui(), get=fake_get(), interactive=True)
    assert read_env(root / ".env")["BANTUSEHAT_MODE"] == "docker"
    assert "  Project URL: " not in io.prompts and "penyimpanan) · WAJIB" not in io.text


def test_docker_mode_status_does_not_demand_cloud_supabase(root):
    (root / ".env").write_text("BANTUSEHAT_MODE=docker\n", encoding="utf-8")
    io = FakeIO([])
    assert wizard.run_setup(root, ["status"], ui=io.ui()) == 0
    assert "./bantusehat up" in io.text


def test_non_interactive_setup_without_mode_asks_nothing_and_sets_no_mode(root):
    io = FakeIO([])
    assert wizard.run_setup(root, ["--yes", "--tanpa-install"], ui=io.ui(), get=fake_get()) == 0
    assert io.prompts == [] and "BANTUSEHAT_MODE" not in read_env(root / ".env")


def test_openssl_vapid_fallback_produces_a_pair_pywebpush_accepts():
    import shutil as _sh
    if not _sh.which("openssl"):
        pytest.skip("openssl tidak ada")
    pywebpush = pytest.importorskip("py_vapid")
    pub, priv = autogen._vapid_pair_openssl()
    raw_pub = base64.urlsafe_b64decode(pub + "=" * (-len(pub) % 4))
    assert len(raw_pub) == 65 and raw_pub[0] == 4
    vapid = pywebpush.Vapid.from_raw(priv.encode())
    from cryptography.hazmat.primitives import serialization
    derived = vapid.public_key.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    assert derived == raw_pub  # kunci publik benar-benar milik kunci privat itu


def test_openssl_fallback_rejects_unexpected_output():
    import subprocess as _sp
    bad = lambda *a, **k: _sp.CompletedProcess(a, 0, b"\x00" * 50, b"")  # noqa: E731
    assert autogen._vapid_pair_openssl(run=bad) is None


def test_autogen_uses_openssl_when_no_venv(monkeypatch):
    monkeypatch.setattr(autogen, "_vapid_pair_openssl", lambda: ("PUB", "PRIV"))
    values, notes = autogen.generate_missing({}, None)
    assert values["WEB_PUSH_VAPID_PUBLIC_KEY"] == "PUB" and not any("VAPID" in n for n in notes)


def test_cloud_setup_that_skips_supabase_fails_but_local_and_unchosen_do_not(root):
    skip_all = [""] * 12
    io = FakeIO(skip_all)
    assert wizard.run_setup(root, ["cloud", "--tanpa-install"], ui=io.ui(), get=fake_get(200), interactive=True) == 1
    assert "belum" in io.text
    for args in (["local", "--tanpa-install"], ["--tanpa-install", "--yes"]):
        (root / ".env").unlink(missing_ok=True)
        assert wizard.run_setup(root, args, ui=FakeIO(skip_all).ui(), get=fake_get(200), interactive=False) == 0


def test_cloud_setup_with_supabase_succeeds(root):
    answers = [SUPA_URL, SUPA_PUB, SUPA_SECRET] + [""] * 8
    assert wizard.run_setup(root, ["cloud", "--tanpa-install"], ui=FakeIO(answers).ui(),
                            get=fake_get(200), interactive=True) == 0
