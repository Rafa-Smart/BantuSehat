"""./bantusehat dev: backend dan web lokal tanpa Docker."""
import sys
import os
import subprocess
import shutil
import threading
import time

from .cli_common import CYN, DIM, GRN, R, ROOT, YLW, _dev_backend_env, _local_env, _pick_ports, _ping_url, _port_busy, _require_supabase_for_dev, _require_venv, _setup_pkg, _sh, fail, info, read_env, step


def _dev_api():
    step("Dev — FastAPI Backend Lokal (uvicorn --reload)")
    _require_venv()
    _local_env("cloud")
    _require_supabase_for_dev()
    uvicorn = ROOT / ".venv" / "bin" / "uvicorn"
    if not uvicorn.exists():
        fail("uvicorn tidak ditemukan di .venv. Jalankan: ./bantusehat setup")
        sys.exit(1)
    from bantusehat_setup import ports as port_choice
    port = _pick_ports([port_choice.API])["BANTUSEHAT_API_PORT"]
    if _port_busy(port):
        fail(f"Port {port} sudah dipakai proses lain.")
        info("Pakai port lain: BANTUSEHAT_API_PORT=8010 ./bantusehat dev api")
        sys.exit(1)
    info(f"FastAPI berjalan di http://localhost:{port}")
    info(f"Dokumentasi API: http://localhost:{port}/docs")
    info("Tekan Ctrl+C untuk berhenti.\n")
    try:
        _sh(
            [str(uvicorn), "app.main:app", "--app-dir", "backend", "--reload",
             "--reload-dir", "backend/app", "--port", port],
            env=_dev_backend_env(),
        )
    except (KeyboardInterrupt, subprocess.CalledProcessError):
        pass


def _require_web():
    if not shutil.which("npm"):
        fail("npm tidak ditemukan.")
        sys.exit(1)
    _setup_pkg()
    from bantusehat_setup import localenv
    problems = localenv.repair_web_mountpoints(ROOT / "web")
    for problem in problems:
        fail(problem)
    if problems:
        sys.exit(1)
    if not localenv.web_deps_installed(ROOT / "web"):
        fail("Dependensi web belum terpasang. Jalankan: ./bantusehat setup cloud")
        sys.exit(1)


def _dev_web():
    step("Dev — Next.js Web Dev Server")
    _require_web()
    _setup_pkg()
    from bantusehat_setup import diagnose
    backend = diagnose.backend_url(read_env())
    from bantusehat_setup import ports as port_choice
    web_port = _pick_ports([port_choice.WEB])["BANTUSEHAT_WEB_PORT"]
    if _port_busy(web_port):
        fail(f"Port {web_port} sudah dipakai proses lain.")
        info("Pakai port lain: BANTUSEHAT_WEB_PORT=3010 ./bantusehat dev web")
        sys.exit(1)
    info(f"Web     : {DIM}http://localhost:{web_port}{R}")
    info(f"Backend : {DIM}{backend}/api/v1 (ubah lewat HEALTY_API_URL di web/.env.local){R}\n")

    def _ping_backend():
        time.sleep(2)
        reachable, status = _ping_url(f"{backend}/api/v1/health", timeout=30)
        tag = f"{GRN}aktif (HTTP {status}){R}" if reachable else f"{YLW}belum merespons — coba ./bantusehat status --prod --wake{R}"
        print(f"\n  {CYN}→{R}  Backend: {tag}\n")

    threading.Thread(target=_ping_backend, daemon=True).start()
    info("Memulai web dev server ... (Ctrl+C untuk berhenti)\n")
    try:
        _sh(["npm", "run", "dev", "--", "-p", web_port], cwd=ROOT / "web")
    except (KeyboardInterrupt, subprocess.CalledProcessError):
        print(f"\n  {YLW}⚠{R}  Dev server dihentikan.\n")


def _dev_all():
    """Backend dan web lokal sekaligus; web diarahkan ke backend lokal, Supabase tetap cloud dari .env."""
    step("Dev — Backend + Web lokal (Supabase cloud dari .env)")
    _require_venv()
    _require_web()
    _local_env("cloud")
    _require_supabase_for_dev()
    uvicorn = ROOT / ".venv" / "bin" / "uvicorn"
    from bantusehat_setup import ports as port_choice
    picked = _pick_ports(port_choice.DEV)
    api_port, web_port = picked["BANTUSEHAT_API_PORT"], picked["BANTUSEHAT_WEB_PORT"]
    busy = [(port, name, var) for port, name, var in ((api_port, "backend", "BANTUSEHAT_API_PORT"),
                                                      (web_port, "web", "BANTUSEHAT_WEB_PORT")) if _port_busy(port)]
    for port, name, var in busy:
        fail(f"Port {port} ({name}) sudah dipakai proses lain.")
        info(f"Pakai port lain: {var}=<port-bebas> ./bantusehat dev")
    if busy:
        sys.exit(1)
    if not uvicorn.exists():
        fail("uvicorn tidak ditemukan di .venv. Jalankan: ./bantusehat setup")
        sys.exit(1)
    api_url = f"http://localhost:{api_port}/api/v1"
    info(f"Backend : {DIM}http://localhost:{api_port}  (docs: /docs){R}")
    info(f"Web     : {DIM}http://localhost:{web_port}  → {api_url}{R}")
    info("Tekan Ctrl+C untuk menghentikan keduanya.\n")
    failed = False
    backend = subprocess.Popen(
        [str(uvicorn), "app.main:app", "--app-dir", "backend", "--reload",
         "--reload-dir", "backend/app", "--port", api_port],
        cwd=ROOT, env=_dev_backend_env())
    try:
        _sh(["npm", "run", "dev", "--", "-p", web_port], cwd=ROOT / "web",
            env={**os.environ, "HEALTY_API_URL": api_url, "NEXT_PUBLIC_HEALTY_API_URL": api_url})
    except KeyboardInterrupt:
        pass
    except subprocess.CalledProcessError:
        failed = True
    finally:
        backend.terminate()
        try:
            backend.wait(timeout=10)
        except subprocess.TimeoutExpired:
            backend.kill()
        print(f"\n  {YLW}⚠{R}  Dev server dihentikan.\n")
    if failed:
        fail("Web dev server berhenti dengan galat (lihat pesan Next.js di atas); backend ikut dihentikan.")
        info("Penyebab umum: next dev lain sudah berjalan di folder web ini. Hentikan dulu, lalu ulangi.")
        sys.exit(1)


def cmd_dev(args):
    target = args[0] if args else ""
    if target == "api":
        _dev_api()
    elif target == "web":
        _dev_web()
    elif not target:
        _dev_all()
    else:
        fail(f"Target tidak dikenal: {target}. Gunakan: dev, dev web, atau dev api")
        sys.exit(1)
