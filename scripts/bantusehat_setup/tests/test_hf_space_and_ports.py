"""Space HF milik sendiri (tanpa Space bawaan pemilik repo) dan pemilihan port."""
from types import SimpleNamespace

from bantusehat_setup import hf_space, ports
from bantusehat_setup.envfile import read_env


def _http(calls, whoami=(200, {"name": "budi"}), create=(200, {})):
    def http(method, url, token, body):
        calls.append((method, url, body))
        return whoami if url.endswith("/whoami-v2") else create
    return http


def _run_without_hf(*_a, **_k):
    return SimpleNamespace(returncode=1, stdout="")


def test_existing_space_url_is_used_without_any_network(tmp_path, monkeypatch):
    monkeypatch.delenv("HF_SPACE_URL", raising=False)
    (tmp_path / ".env").write_text("HF_SPACE_URL=https://huggingface.co/spaces/ana/api\n")
    calls = []
    assert hf_space.ensure_space(tmp_path, None, print, _http(calls)) == "https://huggingface.co/spaces/ana/api"
    assert calls == []


def test_without_space_and_without_terminal_never_falls_back_to_a_default(tmp_path, monkeypatch):
    monkeypatch.delenv("HF_SPACE_URL", raising=False)
    said = []
    assert hf_space.ensure_space(tmp_path, None, said.append) == ""
    assert "HF_SPACE_URL" in said[0]


def test_creates_space_under_own_account_and_remembers_it(tmp_path, monkeypatch):
    monkeypatch.delenv("HF_SPACE_URL", raising=False)
    monkeypatch.setenv("HF_TOKEN", "hf_test_token_value")
    (tmp_path / ".env").write_text("X=1\n")
    calls = []
    url = hf_space.ensure_space(tmp_path, lambda _p: "api-saya", print, _http(calls))
    assert url == "https://huggingface.co/spaces/budi/api-saya"
    assert read_env(tmp_path / ".env")["HF_SPACE_URL"] == url
    assert calls[-1][2]["name"] == "api-saya" and calls[-1][2]["type"] == "space"


def test_existing_remote_space_counts_as_success_and_bad_token_is_reported(tmp_path, monkeypatch):
    monkeypatch.delenv("HF_SPACE_URL", raising=False)
    monkeypatch.setenv("HF_TOKEN", "hf_test_token_value")
    assert hf_space.create_space("x", "t", _http([], create=(409, {}))) == (True, "")
    said = []
    assert hf_space.ensure_space(tmp_path, lambda _p: "", said.append, _http([], whoami=(401, {}))) == ""
    assert said and "ditolak" in said[0]


def test_no_token_at_all_gives_login_instructions(tmp_path, monkeypatch):
    monkeypatch.delenv("HF_SPACE_URL", raising=False)
    monkeypatch.delenv("HF_TOKEN", raising=False)
    said = []
    assert hf_space.ensure_space(tmp_path, lambda _p: "", said.append, _http([]), run=_run_without_hf) == ""
    assert "hf auth login" in said[0]


def test_ports_ask_once_save_and_skip_next_time(tmp_path):
    (tmp_path / ".env").write_text("A=1\n")
    asked = []
    pick = lambda prompt: (asked.append(prompt), "3100")[1]  # noqa: E731
    first = ports.choose(tmp_path, [ports.WEB], lambda _p: False, pick, print, {})
    assert first == {"BANTUSEHAT_WEB_PORT": "3100"}
    assert read_env(tmp_path / ".env")["BANTUSEHAT_WEB_PORT"] == "3100"
    again = ports.choose(tmp_path, [ports.WEB], lambda _p: False, pick, print, {})
    assert again == first and len(asked) == 1


def test_ports_enter_takes_default_and_busy_default_suggests_next_free(tmp_path):
    (tmp_path / ".env").write_text("A=1\n")
    said = []
    chosen = ports.choose(tmp_path, [ports.WEB, ports.API], lambda p: p == "3000", lambda _p: "", said.append, {})
    assert chosen == {"BANTUSEHAT_WEB_PORT": "3001", "BANTUSEHAT_API_PORT": "8000"}
    assert any("3001" in line for line in said)


def test_ports_shell_value_wins_and_no_terminal_keeps_defaults(tmp_path):
    (tmp_path / ".env").write_text("A=1\n")
    assert ports.choose(tmp_path, [ports.WEB], lambda _p: False, None, print, {"BANTUSEHAT_WEB_PORT": "4000"}) == {
        "BANTUSEHAT_WEB_PORT": "4000"}
    assert ports.choose(tmp_path, [ports.API], lambda _p: False, None, print, {}) == {"BANTUSEHAT_API_PORT": "8000"}
    assert "BANTUSEHAT_API_PORT" not in read_env(tmp_path / ".env")


def test_deploy_script_runs_on_bash_3_2_and_has_no_owner_space():
    """macOS membawa bash 3.2: `mapfile`/`readarray` tidak ada. Space pemilik repo tidak boleh jadi bawaan."""
    from pathlib import Path
    root = Path(__file__).resolve().parents[3]
    script = (root / "deploy/huggingface/push_to_hf.sh").read_text()
    assert "mapfile" not in script and "readarray" not in script
    assert "rafa-smart-ai" not in script
    assert "rafa-smart-ai" not in (root / "bantusehat").read_text()
