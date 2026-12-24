#!/usr/bin/env python3
"""Pemeriksa paritas web <-> Flutter untuk aturan yang wajib sama.

Jalankan dari root repo:  python3 scripts/check-parity.py
Exit 0 jika semua cek lolos, 1 jika ada drift. Tidak mengubah berkas apa pun.

Cakupan (sengaja sempit, hanya yang terbukti pernah menyimpang):
  1. Kebijakan kata sandi: konstanta minimal sama di web dan Flutter.
  2. Teks kotak persetujuan privasi: tiga label sama persis.
  3. Teks cadangan pemberitahuan privasi sama persis.
  4. Tidak ada literal "minimal N karakter" untuk sandi yang ditulis langsung
     (harus lewat konstanta kebijakan).
Pemeriksaan endpoint dan layar ada di docs/FEATURE-PARITY.md.
"""
from __future__ import annotations

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
failures: list[str] = []


def read(rel: str) -> str:
    path = ROOT / rel
    if not path.exists():
        failures.append(f"berkas tidak ditemukan: {rel}")
        return ""
    return path.read_text(encoding="utf-8")


def check_password_policy() -> None:
    web = read("web/src/domain/entities/password-policy.ts")
    flutter = read("mobile/lib/domain/entities/password_policy.dart")
    w = re.search(r"PASSWORD_MIN_LENGTH\s*=\s*(\d+)", web)
    f = re.search(r"passwordMinLength\s*=\s*(\d+)", flutter)
    if not w or not f:
        failures.append("konstanta PASSWORD_MIN_LENGTH / passwordMinLength tidak terbaca")
        return
    if w.group(1) != f.group(1):
        failures.append(f"minimal sandi berbeda: web={w.group(1)} flutter={f.group(1)}")

    wl = re.search(r"PASSWORD_LOGIN_MIN_LENGTH\s*=\s*(\d+)", web)
    fl = re.search(r"passwordLoginMinLength\s*=\s*(\d+)", flutter)
    if not wl or not fl:
        failures.append("konstanta PASSWORD_LOGIN_MIN_LENGTH / passwordLoginMinLength tidak terbaca")
    elif wl.group(1) != fl.group(1):
        failures.append(f"minimal sandi masuk berbeda: web={wl.group(1)} flutter={fl.group(1)}")


def check_consent_labels() -> None:
    web = read("web/src/presentation/consent/consent-screen.tsx")
    flutter = read("mobile/lib/presentation/widgets/consent/privacy_notice_content.dart")
    web_labels = re.findall(r"label: '([^']+)'", web)
    flutter_labels = re.findall(r"label: '([^']+)'", flutter)
    # Hanya tiga kotak persetujuan yang diperiksa; ambil label yang memang kotak.
    keys = ("Saya telah membaca", "Saya menyetujui pemrosesan", "Saya memahami bahwa AI")
    web_set = [next((l for l in web_labels if l.startswith(k)), None) for k in keys]
    flutter_set = [next((l for l in flutter_labels if l.startswith(k)), None) for k in keys]
    for i, k in enumerate(keys):
        if web_set[i] is None or flutter_set[i] is None:
            failures.append(f"label persetujuan '{k}...' tidak ditemukan di salah satu sisi")
        elif web_set[i] != flutter_set[i]:
            failures.append(f"label persetujuan berbeda:\n  web:     {web_set[i]}\n  flutter: {flutter_set[i]}")


def check_hardcoded_password_literals() -> None:
    # Pola teks minimal sandi yang ditulis langsung (bukan lewat konstanta).
    pattern = re.compile(r"minimal\s+(\d+)\s+karakter|Minimal\s+(\d+)\s+karakter", re.I)
    targets = [
        "web/src/presentation/auth",
        "web/src/data/auth",
        "web/src/domain/usecases",
        "mobile/lib/presentation/screens/login_screen.dart",
        "mobile/lib/presentation/screens/password_reset_screen.dart",
        "mobile/lib/data/auth",
    ]
    for rel in targets:
        base = ROOT / rel
        paths = [base] if base.is_file() else [p for p in base.rglob("*") if p.suffix in {".ts", ".tsx", ".dart"}]
        for p in paths:
            for lineno, line in enumerate(p.read_text(encoding="utf-8").splitlines(), 1):
                if "PASSWORD_MIN_LENGTH" in line or "passwordMinLength" in line:
                    continue
                if pattern.search(line) and "karakter" in line and "sandi" in line.lower():
                    failures.append(f"literal sandi tanpa konstanta: {p.relative_to(ROOT)}:{lineno}: {line.strip()[:120]}")
                if "placeholder=\"Minimal" in line:
                    failures.append(f"placeholder sandi hardcoded: {p.relative_to(ROOT)}:{lineno}")


def _normalize_text(value: str) -> str:
    return re.sub(r"\s+", " ", value).strip()


def check_fallback_privacy_notice() -> None:
    """Teks cadangan pemberitahuan privasi (saat backend tak terjangkau) harus sama."""
    web = read("web/src/data/patient-consent/patient-consent-repository-impl.ts")
    flutter = read("mobile/lib/data/repositories/patient_consent_repository_impl.dart")
    web_bodies = [_normalize_text(b) for b in re.findall(r"body: '([^']+)'", web)]
    flutter_raw = re.findall(r"body:\s*((?:'[^']*'\s*)+),", flutter)
    flutter_bodies = [_normalize_text("".join(re.findall(r"'([^']*)'", b))) for b in flutter_raw]
    web_heads = re.findall(r"heading: '([^']+)'", web)
    flutter_heads = re.findall(r"heading: '([^']+)'", flutter)
    if not web_bodies or web_bodies != flutter_bodies or web_heads != flutter_heads:
        failures.append("teks cadangan pemberitahuan privasi berbeda antara web dan Flutter")


def main() -> int:
    check_password_policy()
    check_consent_labels()
    check_fallback_privacy_notice()
    check_hardcoded_password_literals()
    if failures:
        print("drift paritas ditemukan:")
        for item in failures:
            print(f"- {item}")
        return 1
    print("paritas OK: kebijakan sandi, label persetujuan, teks cadangan privasi, dan literal sandi konsisten.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
