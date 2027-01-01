"""./bantusehat build dan deploy."""
import sys
import subprocess
import os
import secrets
import shutil

from .cli_common import BOLD, DIM, R, ROOT, _ensure_space_url, _is_placeholder, _setup_pkg, _sh, fail, info, ok, read_env, step, warn


def _ensure_local_signing(key_props):
    """Gradle menolak build release tanpa tanda tangan. Bila pengguna belum punya kunci rilis sendiri,
    buat kunci uji lokal (berkas ter-ignore git) agar APK tetap bisa dipasang di perangkat sendiri."""
    env_ready = all(os.environ.get(k) for k in (
        "ANDROID_KEYSTORE_PATH", "ANDROID_KEYSTORE_PASSWORD", "ANDROID_KEY_ALIAS", "ANDROID_KEY_PASSWORD"))
    if key_props.exists() or env_ready:
        return
    if not shutil.which("keytool"):
        fail("Belum ada kunci tanda tangan (android/key.properties) dan keytool (JDK) tidak ditemukan.")
        info("Pasang JDK 17+, atau buat mobile/android/key.properties sendiri (lihat docs/NEW_SUPABASE_PROJECT_SETUP.md).")
        sys.exit(1)
    store = key_props.parent / "kunci-uji-lokal.jks"
    password = secrets.token_urlsafe(18)
    subprocess.run(
        ["keytool", "-genkeypair", "-keystore", str(store), "-alias", "uji", "-keyalg", "RSA", "-keysize", "2048",
         "-validity", "10000", "-storepass", password, "-keypass", password, "-dname", "CN=BantuSehat Uji Lokal"],
        check=True, capture_output=True)
    key_props.write_text(
        f"storeFile={store}\nstorePassword={password}\nkeyAlias=uji\nkeyPassword={password}\n", encoding="utf-8")
    key_props.chmod(0o600)
    warn("Belum ada kunci rilis: APK ditandatangani kunci uji lokal (mobile/android/key.properties, tidak masuk git).")
    info("APK ini untuk dipasang di perangkat sendiri, bukan untuk Play Store.")


def cmd_build(args):
    if not args or args[0] != "apk":
        fail("Gunakan: ./bantusehat build apk")
        sys.exit(1)

    step("Build — Flutter Release APK")

    if not shutil.which("flutter"):
        fail("flutter tidak ditemukan. Pasang Flutter SDK terlebih dahulu.")
        sys.exit(1)

    env = read_env()
    supabase_url = env.get("SUPABASE_URL", "")
    supabase_key = (
        env.get("SUPABASE_PUBLISHABLE_KEY")
        or env.get("SUPABASE_ANON_KEY", "")
    )
    _setup_pkg()
    from bantusehat_setup import diagnose
    api_url = env.get("HEALTY_API_URL") or f"{diagnose.backend_url(env)}/api/v1"
    google_id = env.get(
        "GOOGLE_WEB_CLIENT_ID",
        "563508472365-ihajk446173g1bvoklei5eqcqf7kb8tg.apps.googleusercontent.com",
    )

    if _is_placeholder(supabase_url):
        fail("SUPABASE_URL belum diisi di .env. APK butuh Supabase: jalankan ./bantusehat setup cloud (atau isi SUPABASE_URL sendiri).")
        sys.exit(1)
    if _is_placeholder(supabase_key):
        fail("SUPABASE_PUBLISHABLE_KEY belum diisi di .env")
        sys.exit(1)

    info(f"API URL  : {DIM}{api_url}{R}")
    info(f"Supabase : {DIM}{supabase_url}{R}")
    info(f"Key      : {DIM}{_setup_pkg()[0].mask(supabase_key)}{R}")

    key_props = ROOT / "mobile" / "android" / "key.properties"
    _ensure_local_signing(key_props)

    info("Memperbarui dependensi mobile ...")
    _sh(["flutter", "pub", "get"], cwd=ROOT / "mobile")

    build_cmd = [
        "flutter", "build", "apk", "--release",
        f"--dart-define=HEALTY_API_URL={api_url}",
        f"--dart-define=SUPABASE_URL={supabase_url}",
        f"--dart-define=SUPABASE_PUBLISHABLE_KEY={supabase_key}",
        f"--dart-define=GOOGLE_WEB_CLIENT_ID={google_id}",
    ]

    info("Memulai build APK release (2–5 menit) ...\n")
    try:
        _sh(build_cmd, cwd=ROOT / "mobile")
        apk = ROOT / "mobile/build/app/outputs/flutter-apk/app-release.apk"
        print()
        ok(f"{BOLD}APK berhasil di-build!{R}")
        if apk.exists():
            mb = apk.stat().st_size / (1024 * 1024)
            info(f"Lokasi : {DIM}{apk}{R}")
            info(f"Ukuran : {DIM}{mb:.1f} MB{R}")
    except subprocess.CalledProcessError:
        fail("Build APK gagal. Periksa output di atas.")
        sys.exit(1)
    print()


def cmd_deploy(args):
    target = args[0] if args else ""

    if target == "backend":
        step("Deploy — Backend ke Hugging Face Space")
        script = ROOT / "deploy" / "huggingface" / "push_to_hf.sh"
        if not script.exists():
            fail(f"Script tidak ditemukan: {script}")
            sys.exit(1)
        _setup_pkg()
        hf_url = _ensure_space_url()
        if not hf_url:
            sys.exit(1)
        info(f"Target: {DIM}{hf_url}{R}")
        info("Autentikasi: kredensial git, atau login hf (hf auth login) bila git belum punya.")
        try:
            _sh(["bash", str(script), hf_url])
            ok("Deploy backend selesai.")
            info("Pastikan secret Space lengkap (./bantusehat setup prod), lalu: ./bantusehat status --prod --wake")
        except subprocess.CalledProcessError:
            fail("Deploy backend gagal.")
            sys.exit(1)

    elif target == "web":
        step("Deploy — Web ke Vercel")
        if not shutil.which("vercel"):
            fail("Vercel CLI tidak ditemukan.")
            info("Pasang dengan: npm install -g vercel")
            sys.exit(1)
        try:
            _sh(["vercel", "--prod"])
            ok("Deploy web selesai.")
        except subprocess.CalledProcessError:
            fail("Deploy web gagal.")
            sys.exit(1)

    else:
        fail("Tentukan target: backend atau web")
        info("Contoh: ./bantusehat deploy backend")
        info("        ./bantusehat deploy web")
        sys.exit(1)
    print()
