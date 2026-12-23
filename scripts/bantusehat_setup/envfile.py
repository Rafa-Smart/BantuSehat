"""Baca dan tulis berkas .env tanpa merusak komentar atau urutan baris."""
from __future__ import annotations

import os
import re
from pathlib import Path

# Nilai contoh dari .env.example. Kunci asli Supabase format baru memang
# diawali "sb_publishable_" / "sb_secret_", jadi prefix saja bukan placeholder.
PLACEHOLDER_VALUES = {
    "https://your-project-id.supabase.co",
    "sb_publishable_replace-me",
    "sb_secret_replace-me",
    "AIzaSy...",
}
PLACEHOLDER_MARKERS = ("replace-me", "your-project-id")

_LINE = re.compile(r"^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$")


def is_placeholder(value: str | None) -> bool:
    v = (value or "").strip()
    return not v or v in PLACEHOLDER_VALUES or any(m in v for m in PLACEHOLDER_MARKERS)


def _unquote(raw: str) -> str:
    v = raw.strip()
    if len(v) >= 2 and v[0] == v[-1] and v[0] in "'\"":
        return v[1:-1]
    return v


def read_env(path: Path) -> dict[str, str]:
    if not path.exists():
        return {}
    result: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        m = _LINE.match(line)
        if m:
            result[m.group(1)] = _unquote(m.group(2))
    return result


def update_env(path: Path, values: dict[str, str]) -> None:
    """Ganti baris KEY=... yang ada (semua duplikat) dan tambahkan yang belum ada."""
    for key, value in values.items():
        if "\n" in value or "\r" in value:
            raise ValueError(f"Nilai {key} tidak boleh berisi baris baru.")
    lines = path.read_text(encoding="utf-8").splitlines() if path.exists() else []
    seen: set[str] = set()
    out: list[str] = []
    for line in lines:
        m = _LINE.match(line)
        if m and m.group(1) in values:
            key = m.group(1)
            out.append(f"{key}={values[key]}")
            seen.add(key)
        else:
            out.append(line)
    missing = [k for k in values if k not in seen]
    if missing:
        if out and out[-1].strip():
            out.append("")
        out.append("# Ditambahkan oleh ./bantusehat setup")
        out.extend(f"{k}={values[k]}" for k in missing)
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_text("\n".join(out) + "\n", encoding="utf-8")
    try:
        os.chmod(tmp, 0o600)
    except OSError:
        pass
    os.replace(tmp, path)


def mask(value: str) -> str:
    v = (value or "").strip()
    return f"…{v[-4:]}" if len(v) > 8 else "…"


def local_setting(root: Path, name: str, default: str) -> str:
    """Nilai seperti yang dilihat docker compose: variabel shell dulu, lalu .env, lalu bawaan.

    Dipakai untuk port BANTUSEHAT_*; tanpa ini port yang ditulis di .env diabaikan CLI
    padahal compose memakainya."""
    import os
    return os.environ.get(name) or read_env(root / ".env").get(name) or default
