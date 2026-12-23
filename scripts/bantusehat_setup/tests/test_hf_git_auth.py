"""deploy/huggingface/hf_git_auth.sh: push ke Space memakai login `hf` bila git belum punya kredensial."""
import os
import shutil
import subprocess
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[3]
AUTH_SH = REPO / "deploy" / "huggingface" / "hf_git_auth.sh"
PUSH_SH = REPO / "deploy" / "huggingface" / "push_to_hf.sh"
FAKE_TOKEN = "hf_" + "t" * 34  # palsu

pytestmark = pytest.mark.skipif(not shutil.which("bash") or not shutil.which("git"), reason="butuh bash dan git")


def _env(tmp_path: Path, *, hf_logged_in: bool, git_credential: bool) -> dict:
    bin_dir, home = tmp_path / "bin", tmp_path / "home"
    bin_dir.mkdir()
    home.mkdir()
    hf = bin_dir / "hf"
    body = f'echo "{FAKE_TOKEN}"' if hf_logged_in else "exit 1"
    hf.write_text(f'#!/bin/sh\nif [ "$1 $2" = "auth token" ]; then {body}; exit 0; fi\nexit 1\n')
    hf.chmod(0o755)
    gitconfig = home / ".gitconfig"
    if git_credential:
        store = home / ".git-credentials"
        store.write_text("https://user:stored@huggingface.co\n")
        gitconfig.write_text(f"[credential]\n\thelper = store --file={store}\n")
    else:
        gitconfig.write_text("")
    env = {k: v for k, v in os.environ.items() if not k.startswith(("GIT_", "SSH_ASKPASS"))}
    env.update(PATH=f"{bin_dir}{os.pathsep}{env['PATH']}", HOME=str(home),
               GIT_CONFIG_GLOBAL=str(gitconfig), GIT_CONFIG_NOSYSTEM="1", XDG_CONFIG_HOME=str(home))
    return env


def _auth_args(env: dict) -> list[str]:
    out = subprocess.run(["bash", "-c", f'. "{AUTH_SH}"; hf_git_auth_args'], env=env,
                         capture_output=True, text=True, check=True).stdout
    return [line for line in out.splitlines() if line]


def _fill(env: dict, args: list[str]) -> str:
    return subprocess.run(["git", *args, "credential", "fill"], input="protocol=https\nhost=huggingface.co\n\n",
                          env={**env, "GIT_TERMINAL_PROMPT": "0"}, capture_output=True, text=True,
                          check=False).stdout


def test_uses_hf_login_when_git_has_no_credential_without_printing_token(tmp_path):
    env = _env(tmp_path, hf_logged_in=True, git_credential=False)
    args = _auth_args(env)
    assert args[:2] == ["-c", "credential.helper="]
    assert FAKE_TOKEN not in "".join(args)
    assert f"password={FAKE_TOKEN}" in _fill(env, args)


def test_keeps_existing_git_credential(tmp_path):
    env = _env(tmp_path, hf_logged_in=True, git_credential=True)
    assert _auth_args(env) == []
    assert "password=stored" in _fill(env, [])


def test_falls_back_to_prompt_when_hf_not_logged_in(tmp_path):
    env = _env(tmp_path, hf_logged_in=False, git_credential=False)
    assert _auth_args(env) == []


def test_helper_ignores_store_and_erase(tmp_path):
    env = _env(tmp_path, hf_logged_in=True, git_credential=False)
    helper = _auth_args(env)[3].removeprefix("credential.helper=!")

    def run(op: str) -> str:
        return subprocess.run(["sh", "-c", helper + ' "$@"', "_", op], env=env, capture_output=True,
                              text=True, check=True).stdout

    assert FAKE_TOKEN in run("get")
    assert run("store") == "" and run("erase") == ""


def test_push_script_sources_helper_and_passes_args_to_push():
    script = PUSH_SH.read_text(encoding="utf-8")
    assert '. "$SCRIPT_DIR/hf_git_auth.sh"' in script
    assert 'git "${HF_AUTH[@]}" push origin HEAD:main' in script
    subprocess.run(["bash", "-n", str(PUSH_SH)], check=True)
