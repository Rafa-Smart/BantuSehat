"""
Ambil daftar rumah sakit resmi dari RS Online (SIRS) Kemenkes RI dan tulis ke
data/seed_healthcare_facilities.json. File itu yang di-seed, jadi isinya tercatat di git.

Sumber: https://sirs.kemkes.go.id/fo/home/list_prop_noncovid?id=0 (dipakai peta publik
RS Online). Setiap baris menunjuk halaman profil resmi /fo/home/profile_rs/<kode>.
Jalankan ulang sebelum 180 hari agar verified_at tidak kedaluwarsa.
"""

import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

LIST_URL = "https://sirs.kemkes.go.id/fo/home/list_prop_noncovid?id=0"
PROFILE_URL = "https://sirs.kemkes.go.id/fo/home/profile_rs/{kode}"
OUT = Path(__file__).resolve().parents[1] / "data" / "seed_healthcare_facilities.json"
# Batas wilayah Indonesia; koordinat di luar ini salah input di sumber dan dilewati.
LAT_RANGE, LON_RANGE = (-11.5, 6.5), (94.5, 141.5)


def clean(value) -> str:
    return " ".join(str(value or "").split())


def to_rows(payload: dict, verified_at: str) -> tuple[list[dict], int]:
    rows, skipped, seen = [], 0, set()
    for rs in payload.get("rs", []):
        kode, name, address = clean(rs.get("kode")), clean(rs.get("nama")), clean(rs.get("alamat"))
        coords = rs.get("koordinat") or []
        try:
            lat, lon = float(coords[0]), float(coords[1])
        except (TypeError, ValueError, IndexError):
            skipped += 1
            continue
        if (not kode.isdigit() or kode in seen or not name or not address
                or not LAT_RANGE[0] <= lat <= LAT_RANGE[1] or not LON_RANGE[0] <= lon <= LON_RANGE[1]):
            skipped += 1
            continue
        seen.add(kode)
        rows.append({
            "name": name,
            "type": "hospital",
            "is_24_hours": None,
            "has_emergency_room": None,
            "phone_number": clean(rs.get("telepon")) or None,
            "address": address,
            "city": None,
            "latitude": lat,
            "longitude": lon,
            "verified_bpom": False,
            "source": "sirs_kemenkes_ri",
            "source_url": PROFILE_URL.format(kode=kode),
            "is_verified": True,
            "verified_at": verified_at,
        })
    rows.sort(key=lambda r: r["source_url"])
    return rows, skipped


def main() -> int:
    req = urllib.request.Request(LIST_URL, headers={"User-Agent": "bantusehat-seed/1.0"})
    with urllib.request.urlopen(req, timeout=180) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    verified_at = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    rows, skipped = to_rows(payload, verified_at)
    if not rows:
        print("❌ Daftar RS kosong; file tidak diubah.")
        return 1
    # Satu RS per baris: diff git tetap terbaca saat data diperbarui.
    body = ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows)
    OUT.write_text("[\n" + body + "\n]\n", encoding="utf-8")
    print(f"✅ {len(rows)} RS ditulis ke {OUT.name}; {skipped} dilewati (koordinat/data tidak valid).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
