"""Alur ``./bantusehat setup``: satu layanan per layar, Enter untuk lanjut."""
from __future__ import annotations

import getpass
import os
import re
import shutil
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path

from .autogen import generate_missing
from .catalog import SERVICES, Service, find_service
from .checks import CHECKS, INVALID, VALID, http_get
from .envfile import is_placeholder, mask, read_env, update_env

MAX_TRIES = 3

# Dua cara menjalankan di laptop. Disimpan di .env (BANTUSEHAT_MODE) agar status/summary tahu
# apakah Supabase cloud wajib. Produksi punya panduan sendiri (./bantusehat setup prod).
MODE_DOCKER, MODE_CLOUD = "docker", "cloud"
MODE_KEY = "BANTUSEHAT_MODE"
GO_PROD = 10  # kode balik run_setup: pengguna memilih produksi; CLI menjalankan setup prod
_MODE_WORDS = {"local": MODE_DOCKER, "docker": MODE_DOCKER, "lokal": MODE_DOCKER, "cloud": MODE_CLOUD}
SKIPPED, ACTIVE, MISSING = "dilewati", "aktif", "belum"


class UI:
    def __init__(self, out: Callable[[str], None] = print, ask: Callable[[str], str] = input,
                 ask_secret: Callable[[str], str] = getpass.getpass, color: bool | None = None):
        self.out = out
        self.ask, self.ask_secret = self._eof_safe(ask), self._eof_safe(ask_secret)
        if color is None:
            color = sys.stdout.isatty() and not os.environ.get("NO_COLOR")
        self._c = color

    @staticmethod
    def _eof_safe(reader: Callable[[str], str]) -> Callable[[str], str]:
        # Ctrl+D / input habis diperlakukan seperti Enter (lewati), bukan crash.
        def read(prompt: str) -> str:
            try:
                return reader(prompt)
            except EOFError:
                return ""
        return read

    def _paint(self, code: str, text: str) -> str:
        return f"\033[{code}m{text}\033[0m" if self._c else text

    def title(self, text: str) -> None:
        self.out("\n" + self._paint("1;97", f"  {text}  " + "─" * max(0, 56 - len(text))))

    def ok(self, msg: str) -> None:
        self.out(f"  {self._paint('92', '✓')}  {msg}")

    def fail(self, msg: str) -> None:
        self.out(f"  {self._paint('91', '✗')}  {msg}")

    def warn(self, msg: str) -> None:
        self.out(f"  {self._paint('93', '⚠')}  {msg}")

    def info(self, msg: str) -> None:
        self.out(f"  {self._paint('96', '→')}  {msg}")

    def dim(self, msg: str) -> None:
        self.out(self._paint("2", f"  {msg}"))

    def confirm(self, prompt: str, default: bool = False) -> bool:
        hint = "[Y/n]" if default else "[y/N]"
        answer = self.ask(f"  {prompt} {hint} ").strip().lower()
        return default if not answer else answer in ("y", "ya", "yes")


class Paths:
    def __init__(self, root: Path):
        self.root = root
        self.env = root / ".env"
        self.env_example = root / ".env.example"
        self.web_env = root / "web" / ".env.local"
        self.web_env_example = root / "web" / ".env.example"
        self.venv_python = root / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")


# ─── layanan ──────────────────────────────────────────────────────────────────

def _filled(svc: Service, env: dict[str, str]) -> bool:
    return all(not is_placeholder(env.get(f.env)) for f in svc.fields)


def _show_guide(ui: UI, svc: Service, position: str) -> None:
    ui.title(f"{position}{svc.title} · {svc.tier.upper()}")
    ui.out(f"  Untuk apa  : {svc.purpose}")
    ui.out(f"  Tanpa ini  : {svc.without}")
    ui.out("")
    for i, step in enumerate(svc.steps, 1):
        ui.out(f"  {i}. {step}")
    if svc.note:
        ui.out("")
        ui.dim(f"Catatan: {svc.note}")
    ui.out("")
    ui.dim("Tekan Enter tanpa isi untuk melewati layanan ini.")


def _collect(ui: UI, svc: Service) -> dict[str, str] | None:
    values: dict[str, str] = {}
    for f in svc.fields:
        for _ in range(MAX_TRIES):
            reader = ui.ask_secret if f.secret else ui.ask
            raw = reader(f"  {f.label}: ").strip()
            if not raw:
                return None
            if re.fullmatch(f.pattern, raw):
                values[f.env] = raw.rstrip("/") if f.env.endswith("_URL") else raw
                break
            ui.fail(f"Format tidak sesuai. Contoh: {f.example}")
        else:
            ui.warn(f"{MAX_TRIES}x format tidak sesuai. Layanan ini dilewati dulu.")
            return None
    return values


def _save(paths: Paths, svc: Service, values: dict[str, str]) -> None:
    update_env(paths.env, values)
    if svc.web_mirror and paths.web_env.exists():
        update_env(paths.web_env, {web: values[src] for web, src in svc.web_mirror.items() if src in values})


def run_service(ui: UI, paths: Paths, svc: Service, position: str = "",
                force: bool = False, get=http_get) -> str:
    env = read_env(paths.env)
    if _filled(svc, env) and not force:
        shown = ", ".join(f"{f.env}={env[f.env] if not f.secret else mask(env[f.env])}" for f in svc.fields)
        ui.ok(f"{svc.title}: sudah terisi ({shown})")
        if not ui.confirm("Ganti?"):
            return ACTIVE
    _show_guide(ui, svc, position)
    for _ in range(MAX_TRIES):
        values = _collect(ui, svc)
        if values is None:
            ui.info(f"{svc.title} dilewati. Isi nanti dengan: ./bantusehat setup {svc.key}")
            return ACTIVE if _filled(svc, env) else SKIPPED
        result = None
        if svc.check:
            ui.info("Memeriksa ke penyedia …")
            result = CHECKS[svc.check](values, get)
            if result.status == INVALID:
                ui.fail(result.detail)
                if ui.confirm("Coba masukkan lagi?", default=True):
                    continue
                ui.info(f"Tidak disimpan. Isi nanti dengan: ./bantusehat setup {svc.key}")
                return ACTIVE if _filled(svc, env) else SKIPPED
            values.update(result.extra)
            (ui.ok if result.status == VALID else ui.warn)(result.detail)
        _save(paths, svc, values)
        ui.ok("Tersimpan ke .env" + (" dan web/.env.local" if svc.web_mirror else ""))
        return ACTIVE
    return ACTIVE if _filled(svc, env) else SKIPPED


# ─── tahapan ──────────────────────────────────────────────────────────────────

def prepare_files(ui: UI, paths: Paths) -> None:
    for src, dst, label in ((paths.env_example, paths.env, ".env"),
                            (paths.web_env_example, paths.web_env, "web/.env.local")):
        if dst.exists():
            ui.ok(f"{label} sudah ada (isi lama dipertahankan)")
        elif src.exists():
            shutil.copy(src, dst)
            ui.ok(f"{label} dibuat dari template")
        else:
            ui.warn(f"Template {src.name} tidak ditemukan; {label} dilewati")


def auto_configure(ui: UI, paths: Paths) -> None:
    values, notes = generate_missing(read_env(paths.env), paths.venv_python)
    if values:
        update_env(paths.env, values)
        for key in values:
            ui.ok(f"{key} dibuat otomatis")
    else:
        ui.ok("Semua kunci internal sudah ada; tidak ada yang diubah")
    for note in notes:
        ui.warn(note)


def summary(ui: UI, paths: Paths) -> int:
    env = read_env(paths.env)
    ui.title("Ringkasan")
    missing_required = False
    mode = env.get(MODE_KEY, "")
    for svc in SERVICES:
        if _filled(svc, env):
            ui.ok(f"{svc.title:<44} aktif")
        elif svc.key == "supabase" and mode == MODE_DOCKER:
            ui.dim(f"–  {svc.title:<44} disediakan Docker (./bantusehat up); cloud hanya untuk dev/produksi")
        elif svc.tier == "wajib":
            missing_required = True
            ui.fail(f"{svc.title:<44} belum  → ./bantusehat setup {svc.key}")
        else:
            ui.dim(f"–  {svc.title:<44} dilewati → ./bantusehat setup {svc.key}")
    ui.out("")
    if mode == MODE_DOCKER:
        ui.info("Mulai              : ./bantusehat up   (Supabase lokal + seed + backend + web, lewat Docker)")
    elif mode == MODE_CLOUD:
        ui.info("Mulai              : ./bantusehat dev  (backend + web lokal, Supabase cloud dari .env)")
    else:
        ui.info("Semua di laptop    : ./bantusehat up   (Supabase lokal + seed + backend + web)")
        ui.info("Pakai Supabase cloud: ./bantusehat dev  (backend + web lokal)")
    ui.info("Periksa lingkungan : ./bantusehat doctor   ·   Ke produksi: ./bantusehat setup prod")
    if is_placeholder(env.get("GEMINI_API_KEY")):
        ui.warn("GEMINI_API_KEY kosong: korpus RAG tidak akan terisi saat seed. "
                "Isi dengan ./bantusehat setup gemini.")
    if missing_required:
        ui.warn("Layanan wajib belum lengkap; aplikasi belum bisa dipakai penuh.")
    return 1 if missing_required else 0


def _usage(ui: UI) -> None:
    ui.out("  ./bantusehat setup                 Tanya dulu: Docker lokal, Supabase cloud, atau produksi")
    ui.out("  ./bantusehat setup local           Untuk ./bantusehat up (Docker). Tidak ada API key yang wajib")
    ui.out("  ./bantusehat setup cloud           Untuk ./bantusehat dev (kode lokal + Supabase cloud)")
    ui.out("  ./bantusehat setup prod            Panduan ke produksi: Supabase cloud, HF Space, Vercel, GitHub")
    ui.out("  ./bantusehat setup <layanan>       Isi atau ganti satu layanan saja")
    ui.out("  Opsi: --yes (tanpa pertanyaan), --tanpa-install (lewati instalasi dependensi)")
    ui.out("  Layanan: " + ", ".join(s.key for s in SERVICES))


def _default_mode(env: dict[str, str]) -> str:
    saved = env.get(MODE_KEY, "")
    if saved in (MODE_DOCKER, MODE_CLOUD):
        return saved
    url = env.get("SUPABASE_URL", "")
    cloud = not is_placeholder(url) and "localhost" not in url and "127.0.0.1" not in url
    return MODE_CLOUD if cloud else MODE_DOCKER


def choose_mode(ui: UI, env: dict[str, str]) -> str:
    """Kembalikan MODE_DOCKER, MODE_CLOUD, atau "prod"."""
    default = "2" if _default_mode(env) == MODE_CLOUD else "1"
    ui.title("Mau menjalankan BantuSehat di mana?")
    ui.out("  1  Semua di laptop lewat Docker  → ./bantusehat up   (tanpa akun cloud, tanpa API key wajib)")
    ui.out("  2  Kode di laptop + Supabase cloud → ./bantusehat dev  (butuh proyek Supabase)")
    ui.out("  3  Produksi: Supabase cloud + HF Space + Vercel → ./bantusehat setup prod")
    choices = {"1": MODE_DOCKER, "2": MODE_CLOUD, "3": "prod"}
    for _ in range(MAX_TRIES):
        answer = ui.ask(f"  Pilih 1, 2, atau 3 [{default}]: ").strip() or default
        if answer in choices:
            return choices[answer]
        ui.warn("Ketik 1, 2, atau 3.")
    return choices[default]


def services_for(mode: str) -> list[Service]:
    """Docker menyediakan Supabase sendiri, jadi kunci Supabase cloud tidak ditanyakan."""
    return [s for s in SERVICES if not (mode == MODE_DOCKER and s.key == "supabase")]


def run_setup(root: Path, args: list[str], install_deps: Callable[[], None] | None = None,
              ui: UI | None = None, get=http_get, interactive: bool | None = None) -> int:
    ui = ui or UI()
    paths = Paths(root)
    flags = {a for a in args if a.startswith("-")}
    words = [a.lower() for a in args if not a.startswith("-")]
    if interactive is None:
        interactive = "--yes" not in flags and "-y" not in flags and sys.stdin.isatty()

    mode = ""
    if words and words[0] in _MODE_WORDS:
        mode = _MODE_WORDS[words[0]]
        words = words[1:]
    if words and words[0] in ("help", "bantuan"):
        _usage(ui)
        return 0
    if words and words[0] == "status":
        return summary(ui, paths)
    if words:
        svc = find_service(words[0])
        if svc is None:
            ui.fail(f"Layanan '{words[0]}' tidak dikenal.")
            _usage(ui)
            return 1
        if not paths.env.exists():
            prepare_files(ui, paths)
        if not interactive:
            ui.fail("Pengisian layanan butuh terminal interaktif.")
            return 1
        run_service(ui, paths, svc, force=True, get=get)
        return 0

    if not mode and interactive:
        mode = choose_mode(ui, read_env(paths.env))
        if mode == "prod":
            return GO_PROD
    services = services_for(mode)
    total = 3 + len(services)
    ui.title(f"Langkah 1 dari {total} · Berkas konfigurasi")
    prepare_files(ui, paths)
    if mode:
        update_env(paths.env, {MODE_KEY: mode})

    ui.title(f"Langkah 2 dari {total} · Dependensi (Python, web, Flutter)")
    if "--tanpa-install" in flags or install_deps is None:
        ui.info("Instalasi dependensi dilewati")
    else:
        try:
            install_deps()
        except (subprocess.CalledProcessError, OSError) as exc:
            # Instalasi gagal tidak boleh menghentikan panduan pengisian kunci.
            ui.warn(f"Instalasi dependensi gagal ({type(exc).__name__}). Panduan tetap dilanjutkan.")

    ui.title(f"Langkah 3 dari {total} · Kunci internal otomatis")
    auto_configure(ui, paths)

    if not interactive:
        ui.info("Mode tanpa pertanyaan: pengisian API key dilewati.")
    else:
        for i, svc in enumerate(services, start=4):
            run_service(ui, paths, svc, position=f"Langkah {i} dari {total} · ", get=get)
    code = summary(ui, paths)
    # Jalur cloud tanpa Supabase tidak bisa dipakai: laporkan gagal agar skrip/CI tidak mengira lengkap.
    return code if mode == MODE_CLOUD else 0
