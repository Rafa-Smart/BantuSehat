"""Pilih port lokal: ditanyakan sekali (Enter = bawaan), disimpan di .env, ditawari lain bila bentrok."""
from __future__ import annotations

from collections.abc import Callable
from pathlib import Path

from .envfile import read_env, update_env

# (variabel .env, port bawaan, nama tampilan)
WEB = ("BANTUSEHAT_WEB_PORT", "3000", "Web")
API = ("BANTUSEHAT_API_PORT", "8000", "Backend API")
SUPABASE = ("BANTUSEHAT_SUPABASE_PORT", "54321", "Supabase")
DB = ("BANTUSEHAT_DB_PORT", "54322", "Postgres")
MAIL = ("BANTUSEHAT_MAIL_PORT", "54324", "Mailpit")
STACK = [WEB, API, SUPABASE, DB, MAIL]
DEV = [API, WEB]


def valid_port(text: str) -> bool:
    return text.isdigit() and 1024 <= int(text) <= 65535


def next_free(start: int, busy: Callable[[str], bool], taken: set[str]) -> str:
    port = start
    while port < 65535 and (busy(str(port)) or str(port) in taken):
        port += 1
    return str(port)


def choose(root: Path, ports: list[tuple[str, str, str]], busy: Callable[[str], bool],
           ask: Callable[[str], str] | None, say: Callable[[str], None], environ: dict[str, str],
           force: bool = False) -> dict[str, str]:
    """Kembalikan {variabel: port}. Port yang sudah tersimpan dipakai apa adanya kecuali bentrok.

    ``ask`` None (tanpa terminal) = tidak bertanya; port bentrok dibiarkan agar pemanggil melapor galat.
    Nilai dari shell (environ) selalu menang dan tidak ditanyakan.
    """
    stored = read_env(root / ".env")
    chosen: dict[str, str] = {}
    taken: set[str] = set()
    save: dict[str, str] = {}
    for var, default, name in ports:
        if environ.get(var):
            chosen[var] = environ[var]
            taken.add(chosen[var])
            continue
        current = stored.get(var, "")
        if current and not force and not busy(current):
            chosen[var] = current
            taken.add(current)
            continue
        suggestion = current or default
        if busy(suggestion) or suggestion in taken:
            suggestion = next_free(int(suggestion) + 1, busy, taken)
            say(f"Port {current or default} ({name}) dipakai proses lain; disarankan {suggestion}.")
        if ask is None:
            chosen[var] = current or default
            taken.add(chosen[var])
            continue
        for _ in range(3):
            answer = ask(f"  Port {name} [{suggestion}]: ").strip() or suggestion
            if not valid_port(answer):
                say("Port harus angka 1024-65535.")
            elif busy(answer) or answer in taken:
                say(f"Port {answer} tidak tersedia.")
            else:
                suggestion = answer
                break
        else:
            suggestion = next_free(int(suggestion), busy, taken)
        chosen[var] = suggestion
        taken.add(suggestion)
        save[var] = suggestion
    if save and (root / ".env").exists():
        update_env(root / ".env", save)
    return chosen
