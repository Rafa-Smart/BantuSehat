"""Alat bersama CLI: warna, cetak, .env, subproses, pemeriksaan port."""
import sys
import os
import subprocess
import shutil
import urllib.request
import urllib.error
from pathlib import Path



ROOT = Path(__file__).resolve().parents[2]


R    = "\033[0m"


BOLD = "\033[1m"


DIM  = "\033[2m"


RED  = "\033[91m"


GRN  = "\033[92m"


YLW  = "\033[93m"


BLU  = "\033[94m"


MAG  = "\033[95m"


CYN  = "\033[96m"


WHT  = "\033[97m"


def ok(msg):   print(f"  {GRN}✓{R}  {msg}")


def fail(msg): print(f"  {RED}✗{R}  {msg}")


def warn(msg): print(f"  {YLW}⚠{R}  {msg}")


def info(msg): print(f"  {CYN}→{R}  {msg}")


def step(title):
    bar = "─" * max(0, 52 - len(title))
    print(f"\n{BOLD}{WHT}  {title}  {bar}{R}")


def banner():
    print(f"""\n{BOLD}{CYN}\
  ╔══════════════════════════════════════════════╗
  ║   BantuSehat CLI  ·  Platform Kesehatan      ║
  ║   FastAPI · Next.js · Flutter · Supabase     ║
  ╚══════════════════════════════════════════════╝{R}
""")


def read_env(path: Path = ROOT / ".env") -> dict:
    if not path.exists():
        return {}
    result = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, _, v = line.partition("=")
        result[k.strip()] = v.strip()
    return result


def _sh(cmd, cwd=None, check=True, capture=False, env=None):
    kwargs: dict = dict(
        cwd=cwd or ROOT,
        check=check,
        shell=isinstance(cmd, str),
    )
    if capture:
        kwargs.update(capture_output=True, text=True)
    if env is not None:
        kwargs["env"] = env
    return subprocess.run(cmd, **kwargs)


def _python():
    p = ROOT / ".venv" / "bin" / "python"
    return str(p) if p.exists() else sys.executable


def _backend_env(extra=None):
    """Env untuk menjalankan kode backend: modul `app.*` ada di backend/, skrip di scripts/."""
    base = {**os.environ, **read_env(), **(extra or {})}
    base["PYTHONPATH"] = os.pathsep.join([str(ROOT / "backend"), str(ROOT)])
    return base


def _dev_backend_env():
    """Seperti container up: /docs menyala saat dev, kecuali .env/lingkungan menyetelnya sendiri."""
    docs = os.environ.get("API_DOCS_ENABLED") or read_env().get("API_DOCS_ENABLED") or "true"
    _setup_pkg()
    from bantusehat_setup import localenv
    overrides = localenv.dev_encryption_overrides(read_env(), ROOT)
    if overrides:
        info("Supabase Docker lokal terdeteksi: memakai kunci enkripsi lokal (sama dengan ./bantusehat up).")
    return _backend_env({"API_DOCS_ENABLED": docs, **overrides})


def _port_busy(port):
    import socket
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.5)
        return sock.connect_ex(("127.0.0.1", int(port))) == 0


def _require_venv():
    if not (ROOT / ".venv").exists():
        fail("Virtual environment tidak ditemukan. Jalankan: ./bantusehat setup")
        sys.exit(1)


def _ping_url(url: str, timeout: int = 10):
    try:
        with urllib.request.urlopen(url, timeout=timeout) as r:
            return True, r.status
    except urllib.error.HTTPError as e:
        return True, e.code
    except Exception:
        return False, 0


def _setup_pkg():
    """Paket panduan setup di scripts/bantusehat_setup (satu sumber aturan .env)."""
    scripts_dir = str(ROOT / "scripts")
    if scripts_dir not in sys.path:
        sys.path.insert(0, scripts_dir)
    import bantusehat_setup.envfile as envfile
    import bantusehat_setup.wizard as wizard
    return envfile, wizard


def _is_placeholder(val: str) -> bool:
    # Kunci asli Supabase diawali sb_publishable_/sb_secret_, jadi prefix bukan placeholder.
    return _setup_pkg()[0].is_placeholder(val)


def _ensure_space_url():
    """Space HF milik pengguna: dari .env, atau dibuatkan lewat API (interaktif). Tidak ada Space bawaan."""
    _setup_pkg()
    from bantusehat_setup import hf_space
    ask = input if sys.stdin.isatty() else None
    return hf_space.ensure_space(ROOT, ask, warn)


def _status_get(url, headers):
    from bantusehat_setup import checks
    return checks.http_get(url, headers)


def _call_status(fn, args):
    """Jalankan perintah CLI yang memanggil sys.exit(1) saat gagal; kembalikan kode keluarnya."""
    try:
        fn(args)
    except SystemExit as exc:
        return exc.code if isinstance(exc.code, int) else 1
    return 0


def _ui():
    return _setup_pkg()[1].UI()


def _local_env(mode):
    """.env + kunci internal untuk up/dev tanpa bertanya; tidak pernah menimpa nilai lama."""
    _, wizard = _setup_pkg()
    from bantusehat_setup import localenv
    return localenv.ensure_local_env(_ui(), wizard.Paths(ROOT), mode)


def _require_docker():
    _setup_pkg()
    from bantusehat_setup import localenv
    problem = localenv.docker_problem(subprocess.run, shutil.which)
    if problem:
        fail(problem)
        sys.exit(1)


def _require_supabase_for_dev():
    _setup_pkg()
    from bantusehat_setup import localenv
    problem = localenv.cloud_supabase_problem(read_env(), _port_busy)
    if problem:
        fail(problem)
        sys.exit(1)


def _pick_ports(ports, force=False):
    """Tanyakan port (sekali; tersimpan di .env). Tanpa terminal: pakai bawaan dan biarkan pemeriksaan melapor."""
    _setup_pkg()
    from bantusehat_setup import ports as port_choice
    chosen = port_choice.choose(ROOT, ports, _port_busy, input if sys.stdin.isatty() else None,
                                warn, dict(os.environ), force=force)
    os.environ.update(chosen)
    return chosen
