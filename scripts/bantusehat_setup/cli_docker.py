"""./bantusehat up, down, reset: stack lokal lengkap lewat Docker Compose."""
import sys
import os
import subprocess
import shutil
import time

from .cli_common import ROOT, _is_placeholder, _local_env, _pick_ports, _port_busy, _require_docker, fail, info, ok, read_env, step, warn


def _compose(*args, check=True):
    if not shutil.which("docker"):
        fail("Docker belum terpasang. Pasang Docker Desktop (macOS/Windows) atau Docker Engine (Linux).")
        sys.exit(1)
    return subprocess.run(["docker", "compose", *args], cwd=ROOT, check=check)


def _port(name, default):
    """Port seperti yang dipakai docker compose: shell dulu, lalu .env, lalu bawaan."""
    return os.environ.get(name) or read_env().get(name) or default


def _compose_urls():
    web = _port("BANTUSEHAT_WEB_PORT", "3000")
    api = _port("BANTUSEHAT_API_PORT", "8000")
    return [
        ("Web",       f"http://localhost:{web}"),
        ("API docs",  f"http://localhost:{api}/docs"),
        ("Readiness", f"http://localhost:{api}/api/v1/ready"),
        ("Supabase",  f"http://localhost:{_port('BANTUSEHAT_SUPABASE_PORT', '54321')}"),
        ("Mailpit",   f"http://localhost:{_port('BANTUSEHAT_MAIL_PORT', '54324')}"),
    ], f"http://localhost:{api}/api/v1/ready"


_COMPOSE_PORTS = [
    ("BANTUSEHAT_WEB_PORT", "3000", "Web"),
    ("BANTUSEHAT_API_PORT", "8000", "API"),
    ("BANTUSEHAT_SUPABASE_PORT", "54321", "Supabase"),
    ("BANTUSEHAT_DB_PORT", "54322", "Postgres"),
    ("BANTUSEHAT_MAIL_PORT", "54324", "Mailpit"),
]


def _compose_ports_ok():
    """Port bentrok adalah penyebab gagal terbanyak di laptop lain; beri tahu sebelum docker mencoba."""
    running = subprocess.run(["docker", "compose", "ps", "-q"], cwd=ROOT,
                             capture_output=True, text=True).stdout.strip() if shutil.which("docker") else ""
    if running:
        return True  # stack ini sendiri yang memegang port; up hanya memperbarui
    busy = [(var, port, name) for var, default, name in _COMPOSE_PORTS
            for port in [_port(var, default)] if _port_busy(port)]
    for var, port, name in busy:
        fail(f"Port {port} ({name}) sudah dipakai proses lain.")
        info(f"Pakai port lain: {var}=<port-bebas> ./bantusehat up")
    return not busy


def cmd_up(args):
    step("Up — Supabase lokal + migrasi + seed + backend + web (Docker)")
    extra = ["--profile", "studio"] if "--studio" in args else []
    _require_docker()
    _local_env("docker")  # .env harus ada sebelum port disimpan ke sana
    running = subprocess.run(["docker", "compose", "ps", "-q"], cwd=ROOT, capture_output=True, text=True).stdout.strip()
    if not running:
        from bantusehat_setup import ports as port_choice
        _pick_ports(port_choice.STACK, force="--ports" in args)
    if not _compose_ports_ok():  # sebelum menulis .env: port bentrok tidak meninggalkan berkas baru
        sys.exit(1)
    _local_env("docker")
    from bantusehat_setup import localenv
    localenv.prepare_web_mountpoints(ROOT / "web")
    _compose(*extra, "up", "-d", "--build", "--remove-orphans")
    urls, ready_url = _compose_urls()
    from bantusehat_setup import checks, localenv
    info("Menunggu backend siap (migrasi dan seed berjalan otomatis)...")
    state = localenv.WAITING
    for _ in range(60):
        state = localenv.up_ready_state(*checks.http_get(ready_url, {}, timeout=5))
        if state != localenv.WAITING:
            break
        time.sleep(3)
    if state == localenv.READY:
        ok("Backend siap")
    elif state == localenv.READY_NO_AI:
        ok("Backend siap tanpa AI (GEMINI_API_KEY kosong; fitur lain berjalan)")
    else:
        warn("Backend belum siap. Lihat log: ./bantusehat logs backend")
    _wait_for_seed()
    print()
    for label, url in urls:
        ok(f"{label:<10} {url}")
    if _is_placeholder(read_env().get("GEMINI_API_KEY", "")) and not (ROOT / "data" / "embedding_cache.json").exists():
        warn("GEMINI_API_KEY kosong: korpus RAG TIDAK terisi (embedding butuh Gemini, gratis).")
        info("Isi dengan ./bantusehat setup gemini, lalu ./bantusehat db seed")
    demo_password = read_env().get("BANTUSEHAT_DEMO_PASSWORD", "")
    if demo_password:
        info(f"Akun lokal: pasien.demo@example.com / dokter.demo@example.com, sandi: {demo_password} (acak, hanya di laptop ini)")
    info("Progres seed: ./bantusehat logs seed   ·   Berhenti: ./bantusehat down\n")


def _wait_for_seed(timeout=420):
    """Tunggu kontainer seed selesai (skrining, faskes, RAG); backend siap belum berarti data lengkap."""
    cid = subprocess.run(["docker", "compose", "ps", "-a", "-q", "seed"], cwd=ROOT,
                         capture_output=True, text=True).stdout.strip()
    if not cid:
        return
    info("Menunggu seed data selesai (skrining, fasilitas kesehatan, korpus RAG)...")
    for _ in range(timeout // 3):
        state = subprocess.run(["docker", "inspect", "-f", "{{.State.Status}} {{.State.ExitCode}}", cid],
                               capture_output=True, text=True).stdout.split()
        if state and state[0] == "exited":
            (ok if state[1] == "0" else warn)("Seed data selesai" if state[1] == "0"
                                              else "Seed data gagal sebagian. Lihat: ./bantusehat logs seed")
            return
        time.sleep(3)
    warn("Seed data belum selesai. Pantau: ./bantusehat logs seed")


def cmd_down(_args):
    step("Down — hentikan stack lokal (data tetap tersimpan)")
    _compose("--profile", "studio", "down")


def cmd_reset(args):
    step("Reset — hapus database lokal lalu bangun ulang dari nol")
    _require_docker()
    if "--yes" not in args and "-y" not in args:
        try:
            answer = input("  Semua data Supabase LOKAL akan dihapus (cloud tidak tersentuh). Lanjut? [y/N] ")
        except EOFError:  # tanpa terminal (skrip/CI): jangan hapus apa pun tanpa izin eksplisit
            answer = ""
            print()
        if answer.strip().lower() not in ("y", "ya", "yes"):
            info("Dibatalkan. Tanpa pertanyaan: ./bantusehat reset --yes")
            sys.exit(1)
    _compose("--profile", "studio", "down", "-v")
    cmd_up([a for a in args if a not in ("--yes", "-y")])
