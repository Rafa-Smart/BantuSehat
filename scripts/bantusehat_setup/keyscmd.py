"""Alur ``./bantusehat keys``: kelola kunci API AI di tabel ``ai_provider_keys`` (terenkripsi).

Aturan yang dijaga di sini:
- kunci dibaca lewat input tersembunyi dan dienkripsi SEBELUM disimpan; tidak pernah dicetak;
- kunci yang ditolak penyedia tidak disimpan (kecuali --force);
- ``list`` hanya menampilkan 4 karakter terakhir, status, dan sisa cooldown;
- menambah kunci tidak menyentuh kode atau secret hosting: backend memakainya dalam ~1 menit.
"""
from __future__ import annotations

import getpass
import hashlib
import sys
import time
from collections.abc import Callable
from pathlib import Path
from typing import Any

from . import checks
from .envfile import read_env
from .wizard import UI

PROVIDERS = ("gemini", "groq", "opencode")
USAGE = (
    "  ./bantusehat keys add <gemini|groq|opencode> [--label nama] [--force]   Tambah satu kunci (input tersembunyi)",
    "  ./bantusehat keys list                                                 Status semua kunci (tanpa menampilkan kunci)",
    "  ./bantusehat keys test [id]                                            Uji kunci ke penyedia; yang lolos diaktifkan lagi",
    "  ./bantusehat keys disable|enable|remove <id>                           Kelola satu kunci (id = awalan dari `keys list`)",
    "  Opsi: --local (Supabase Docker), --yes (lewati konfirmasi hapus)",
)


def fingerprint(secret: str) -> str:
    """Harus sama dengan ``key_fingerprint`` di backend (sha256 heksa)."""
    return hashlib.sha256(secret.encode("utf-8")).hexdigest()


def aad(provider: str) -> str:
    return f"ai_provider_keys:{provider}"


def _check(provider: str, secret: str) -> checks.CheckResult:
    if provider == "gemini":
        return checks.check_gemini({"GEMINI_API_KEY": secret})
    if provider == "groq":
        return checks.check_groq({"GROQ_API_KEY": secret})
    return checks.CheckResult(checks.UNKNOWN, "OpenCode belum punya pengecekan otomatis (kunci disimpan apa adanya).")


def _find(rows: list, prefix: str):
    hits = [r for r in rows if r.id.startswith(prefix)]
    return hits[0] if len(hits) == 1 else None


def _cooldown_text(row, now: float) -> str:
    return f"cooldown {int(row.cooldown_until - now)} dtk" if row.cooldown_until > now else "-"


def run_keys(ui: UI, args: list[str], *, store: Any, encryptor: Any, target: str,
             check: Callable[[str, str], checks.CheckResult] = _check,
             ask_secret: Callable[[str], str] = getpass.getpass, clock: Callable[[], float] = time.time) -> int:
    flags = [a for a in args if a.startswith("-")]
    words = [a for a in args if not a.startswith("-")]
    action = (words[0].lower() if words else "")
    label = args[args.index("--label") + 1] if "--label" in args and args.index("--label") + 1 < len(args) else ""
    if label:
        words = [w for w in words if w != label]
    force, yes = "--force" in flags, bool(set(flags) & {"--yes", "-y"})
    if action == "add":
        return _add(ui, words[1:2], store, encryptor, target, check, ask_secret, label, force)
    if action == "list":
        return _list(ui, store, target, clock)
    if action == "test":
        return _test(ui, words[1:2], store, encryptor, check)
    if action in ("disable", "enable", "remove"):
        return _manage(ui, action, words[1:2], store, yes)
    for line in USAGE:
        ui.out(line)
    return 0 if action in ("", "help") else 1


def _add(ui, rest, store, encryptor, target, check, ask_secret, label, force) -> int:
    provider = (rest[0].lower() if rest else "")
    if provider not in PROVIDERS:
        ui.fail(f"Penyedia harus salah satu dari: {', '.join(PROVIDERS)}.")
        return 1
    if not getattr(encryptor, "is_configured", False):
        ui.fail("DATA_ENCRYPTION_KEY belum diisi di .env. Jalankan ./bantusehat setup dulu. "
                "Nilainya harus SAMA dengan yang dipakai backend produksi, kalau tidak kunci tidak terbaca.")
        return 1
    secret = "".join(ask_secret(f"  Kunci {provider} (input tersembunyi): ").split())
    if not secret:
        ui.warn("Kosong, dilewati.")
        return 1
    result = check(provider, secret)
    if result.status == checks.INVALID and not force:
        ui.fail(f"Kunci ditolak penyedia ({result.detail}). Tidak disimpan. Pakai --force untuk memaksa.")
        return 1
    token = encryptor.encrypt_text(secret, aad=aad(provider))
    try:
        store.insert_key(provider, token, fingerprint(secret), "…" + secret[-4:], label)
    except Exception as exc:
        if "409" in str(exc) or "duplicate" in str(exc).lower():
            ui.warn("Kunci ini sudah ada di tabel (sidik jari sama). Tidak ada yang berubah.")
            return 0
        ui.fail(f"Gagal menyimpan. {store_problem(exc, target)}")
        return 1
    ui.ok(f"Kunci {provider} …{secret[-4:]} tersimpan terenkripsi di {target}. Backend memakainya dalam ±1 menit.")
    return 0


def store_problem(exc: Exception, target: str) -> str:
    """Bedakan 'tidak terhubung' dari 'tabel belum ada'; sarankan perintah yang sesuai target."""
    local = target == "Supabase lokal"
    text = f"{type(exc).__name__} {exc}".lower()
    if "connect" in text or "timeout" in text:
        if local:
            return ("Supabase lokal tidak terjangkau. Jalankan ./bantusehat up dulu "
                    "(port mengikuti BANTUSEHAT_SUPABASE_PORT, bawaan 54321).")
        return f"{target} tidak terjangkau. Periksa SUPABASE_URL di .env dan koneksi internet."
    migrate = "./bantusehat db migrate" if local else "./bantusehat db migrate --cloud"
    return f"Tabel ai_provider_keys tidak terbaca di {target} ({type(exc).__name__}). Terapkan migrasi: {migrate}"


def _list(ui, store, target, clock) -> int:
    try:
        rows = store.list_keys()
    except Exception as exc:
        ui.fail(store_problem(exc, target))
        return 1
    ui.title(f"Kunci AI di {target}")
    if not rows:
        ui.out("  (kosong) Tambah: ./bantusehat keys add gemini|groq|opencode")
        return 0
    now = clock()
    for r in rows:
        ui.out(f"  {r.id[:8]}  {r.provider:<9} {r.hint or '-':<8} {r.status:<9} {_cooldown_text(r, now):<16} "
               f"gagal={r.failures}  {r.label}")
    return 0


def _test(ui, rest, store, encryptor, check) -> int:
    rows = store.list_keys()
    chosen = [r for r in rows if not rest or r.id.startswith(rest[0])]
    if not chosen:
        ui.fail("Tidak ada kunci yang cocok.")
        return 1
    bad = 0
    for r in chosen:
        try:
            secret = encryptor.decrypt_text(r.ciphertext, aad=aad(r.provider))
        except Exception:
            ui.fail(f"{r.id[:8]} {r.provider}: tidak bisa didekripsi (DATA_ENCRYPTION_KEY berbeda dari saat disimpan).")
            bad += 1
            continue
        result = check(r.provider, secret)
        if result.status == checks.VALID:
            if r.status == "invalid":
                store.update_key(r.id, {"status": "active", "consecutive_failures": 0, "cooldown_until": None})
            ui.ok(f"{r.id[:8]} {r.provider} {r.hint}: aktif")
        elif result.status == checks.INVALID:
            store.update_key(r.id, {"status": "invalid"})
            ui.fail(f"{r.id[:8]} {r.provider} {r.hint}: ditolak penyedia, dinonaktifkan")
            bad += 1
        else:
            ui.warn(f"{r.id[:8]} {r.provider} {r.hint}: belum bisa dipastikan ({result.detail})")
    return 1 if bad else 0


def _manage(ui, action, rest, store, yes) -> int:
    if not rest:
        ui.fail(f"Pakai: ./bantusehat keys {action} <id>")
        return 1
    row = _find(store.list_keys(), rest[0])
    if row is None:
        ui.fail("Id tidak ditemukan atau ambigu; lihat `./bantusehat keys list` dan beri awalan lebih panjang.")
        return 1
    if action == "remove":
        if not yes and ui.ask(f"  Hapus permanen kunci {row.provider} {row.hint}? ketik 'ya': ").strip().lower() != "ya":
            ui.warn("Dibatalkan.")
            return 1
        store.delete_key(row.id)
        ui.ok("Kunci dihapus.")
        return 0
    store.update_key(row.id, {"status": "disabled" if action == "disable" else "active",
                              **({} if action == "disable" else {"consecutive_failures": 0, "cooldown_until": None})})
    ui.ok(f"Kunci {row.provider} {row.hint}: {'dinonaktifkan' if action == 'disable' else 'diaktifkan'}.")
    return 0


def build_runtime(root: Path, local: bool) -> tuple[Any, Any, str]:
    """Rangkai store dan encryptor nyata. Hanya dipanggil dari CLI, di dalam python backend."""
    sys.path.insert(0, str(root / "backend"))
    from types import SimpleNamespace

    from app.core.encryption import DataEncryptor
    from app.infrastructure.ai.supabase_ai_key_store import SupabaseAIKeyStore

    from . import dbops

    env = read_env(root / ".env")
    if local:
        url, key = dbops.local_supabase(root)
        target = "Supabase lokal"
    else:
        url, key = env.get("SUPABASE_URL", ""), env.get("SUPABASE_SERVICE_ROLE_KEY") or env.get("SUPABASE_SECRET_KEY", "")
        target = dbops.host_label(url) if url else "Supabase (.env)"
    if local:
        # Harus sama persis dengan kunci backend Docker, bukan kunci cloud di .env.
        settings = SimpleNamespace(DATA_ENCRYPTION_KEYS="", DATA_ENCRYPTION_ACTIVE_KEY_ID="",
                                   DATA_ENCRYPTION_KEY=dbops.local_encryption_key(root))
    else:
        settings = SimpleNamespace(
            DATA_ENCRYPTION_KEYS=env.get("DATA_ENCRYPTION_KEYS", ""), DATA_ENCRYPTION_KEY=env.get("DATA_ENCRYPTION_KEY", ""),
            DATA_ENCRYPTION_ACTIVE_KEY_ID=env.get("DATA_ENCRYPTION_ACTIVE_KEY_ID", ""))
    encryptor = DataEncryptor.from_settings(settings)
    return SupabaseAIKeyStore(url, key), encryptor, target


def main(argv: list[str]) -> int:
    root = Path(__file__).resolve().parents[2]
    store, encryptor, target = build_runtime(root, "--local" in argv)
    if not getattr(store, "configured", False):
        print("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY belum valid di .env. Jalankan ./bantusehat setup supabase.")
        return 1
    return run_keys(UI(), argv, store=store, encryptor=encryptor, target=target)
