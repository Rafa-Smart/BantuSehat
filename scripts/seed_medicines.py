"""
Seed katalog obat dari data/seed_medicines.json (dibangun oleh scripts/build_medicine_dataset.py
dari Cek BPOM dan monografi PIONAS) ke Supabase, dengan embedding Gemini gemini-embedding-001.
Tabel public.medicines dibuat sama persis dengan file: upsert per NIE, lalu baris di luar file dihapus.
"""

import json
import os
import sys
import time
from datetime import datetime, timezone
from urllib.parse import urlparse
import urllib.error
import urllib.request
from supabase_api_keys import secret_key_from_env, service_headers
from rag_seed_contract import is_valid_embedding

backend_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "backend")
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)
from app.core.supabase_credentials import is_allowed_supabase_target, is_service_key


def validate_runtime_credentials(url, service_key, gemini_key):
    if not is_allowed_supabase_target(url, service_key):
        raise ValueError("SUPABASE_URL harus berupa URL proyek HTTPS yang valid.")
    if not is_service_key(service_key):
        raise ValueError("Secret backend Supabase belum dikonfigurasi dengan format service role.")
    if not isinstance(gemini_key, str) or not gemini_key.strip():
        raise ValueError("GEMINI_API_KEY belum dikonfigurasi.")


def validate_medicine_dataset(medicines, *, now=None):
    """Validate complete product, verification, and source metadata before API calls."""
    if not isinstance(medicines, list) or not medicines:
        raise ValueError("Dataset obat kosong atau bukan daftar.")
    now = now or datetime.now(timezone.utc)
    registration_numbers = []
    for med in medicines:
        if not isinstance(med, dict):
            raise ValueError("Setiap record obat harus berupa objek.")
        required_text = ("generic_name", "indication", "standard_dosage")
        if any(not isinstance(med.get(field), str) or not med[field].strip() for field in required_text):
            raise ValueError("Informasi produk obat belum lengkap.")
        brands = med.get("brand_names")
        if not isinstance(brands, list) or any(not isinstance(brand, str) for brand in brands):
            raise ValueError("Daftar merek obat tidak valid.")
        for field in ("warnings", "online_search_query"):
            if not isinstance(med.get(field), str):
                raise ValueError("Metadata pencarian atau peringatan obat tidak valid.")
        if med.get("contraindications") is not None and not isinstance(med["contraindications"], str):
            raise ValueError("Kontraindikasi obat tidak valid.")
        if not isinstance(med.get("drug_class"), str) or med["drug_class"] not in {"Bebas", "Bebas Terbatas", "Keras", "Herbal"}:
            raise ValueError("Klasifikasi produk obat tidak valid.")
        if not isinstance(med.get("is_prescription_required"), bool):
            raise ValueError("Status resep obat harus berupa boolean.")
        if med.get("is_verified") is not True:
            raise ValueError("Setiap produk harus diverifikasi dengan boolean true.")
        registration = med.get("bpom_registration_number")
        if not isinstance(registration, str) or not registration.strip():
            raise ValueError("Setiap produk wajib memiliki NIE BPOM.")
        registration_numbers.append(registration.strip())

        source = urlparse(str(med.get("source_url") or ""))
        clinical_source = urlparse(str(med.get("clinical_source_url") or ""))
        try:
            source_port = source.port
            clinical_port = clinical_source.port
            verified_at = datetime.fromisoformat(str(med.get("verified_at", "")).replace("Z", "+00:00"))
            registration_expires_at = datetime.fromisoformat(
                str(med.get("registration_expires_at", "")).replace("Z", "+00:00")
            ).date()
        except (TypeError, ValueError):
            raise ValueError("Tanggal verifikasi atau URL produk tidak valid.") from None
        if verified_at.tzinfo is None:
            raise ValueError("Waktu verifikasi harus memuat zona waktu.")
        clinical_host = (clinical_source.hostname or "").lower()
        valid_clinical_host = (
            clinical_host == "kemkes.go.id" or clinical_host.endswith(".kemkes.go.id")
            or clinical_host == "pionas.pom.go.id"
        )
        age = now - verified_at.astimezone(timezone.utc)
        if (
            source.scheme != "https" or source.hostname != "cekbpom.pom.go.id"
            or source.username is not None or source.password is not None
            or source_port not in (None, 443) or not source.path.strip("/")
            or clinical_source.scheme != "https" or not valid_clinical_host
            or clinical_source.username is not None or clinical_source.password is not None
            or clinical_port not in (None, 443) or not clinical_source.path.strip("/")
            or age.total_seconds() < 0 or age.total_seconds() > 90 * 24 * 60 * 60
            or registration_expires_at <= now.date()
        ):
            raise ValueError("Provenance BPOM/Klinis tidak valid atau kedaluwarsa.")
    if len(registration_numbers) != len(set(registration_numbers)):
        raise ValueError("Dataset berisi nomor NIE BPOM duplikat.")

def load_env():
    env_vars = {}
    env_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), ".env")
    if not os.path.exists(env_path):
        print("❌ File .env tidak ditemukan!")
        sys.exit(1)
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, val = line.split("=", 1)
                env_vars[key.strip()] = val.strip()
    return env_vars

def get_gemini_embedding(text: str, api_key: str):
    """Menghasilkan vektor embedding 768 dimensi via Gemini gemini-embedding-001."""
    endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent"
    payload = {
        "content": {
            "parts": [{"text": text}]
        },
        "outputDimensionality": 768
    }
    data_bytes = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        endpoint,
        data=data_bytes,
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        method="POST"
    )
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                res_json = json.loads(resp.read().decode("utf-8"))
                return res_json.get("embedding", {}).get("values", [])
        except urllib.error.HTTPError as e:
            if e.code == 429:
                print(f"   [Rate Limit 429] Menunggu jeda 3 detik (Percobaan {attempt+1}/3)...")
                time.sleep(3)
            else:
                print(f"   [Error Gemini] HTTP {e.code}; detail disembunyikan.")
                break
        except Exception as e:
            print(f"   [Exception] {type(e).__name__}; detail disembunyikan.")
            time.sleep(2)
    return []

def upsert_to_supabase(records: list, url: str, service_key: str):
    """Mengirim data batch ke REST endpoint Supabase."""
    endpoint = f"{url.rstrip('/')}/rest/v1/medicines?on_conflict=bpom_registration_number"
    headers = {**service_headers(service_key), "Prefer": "resolution=merge-duplicates"}
    data_bytes = json.dumps(records).encode("utf-8")
    req = urllib.request.Request(endpoint, data=data_bytes, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            return resp.getcode() in (200, 201, 204), resp.getcode(), ""
    except urllib.error.HTTPError as e:
        return False, e.code, "Detail provider disembunyikan."
    except Exception as e:
        return False, 500, f"Kegagalan {type(e).__name__}; detail disembunyikan."


def upload_batches(records, url, service_key, *, batch_size=10):
    """Upload every batch and report partial failure without claiming success."""
    if not records:
        raise ValueError("Tidak ada record obat untuk diunggah.")
    if batch_size < 1:
        raise ValueError("Ukuran batch harus lebih besar dari nol.")
    success_count = 0
    failed = False
    for idx in range(0, len(records), batch_size):
        batch = records[idx:idx + batch_size]
        ok, code, err = upsert_to_supabase(batch, url, service_key)
        if ok:
            success_count += len(batch)
            print(f"   ✅ Berhasil simpan batch {idx+1}–{idx+len(batch)}.")
        else:
            failed = True
            print(f"   ❌ Gagal pada batch {idx+1}: HTTP {code}.")
            if code in (400, 404):
                print("   Periksa migrasi dan kontrak tabel katalog obat sebelum mengulang seeding.")
    return success_count, failed

def prune_unlisted(medicines, url, service_key):
    """Hapus baris obat yang NIE-nya tidak ada di dataset agar tabel sama persis dengan file."""
    keep = {med["bpom_registration_number"] for med in medicines}
    endpoint = f"{url.rstrip('/')}/rest/v1/medicines"
    headers = service_headers(service_key)
    req = urllib.request.Request(f"{endpoint}?select=id,bpom_registration_number", headers=headers)
    with urllib.request.urlopen(req, timeout=30) as resp:
        rows = json.loads(resp.read().decode("utf-8"))
    stale = [str(row["id"]) for row in rows if row.get("bpom_registration_number") not in keep]
    for start in range(0, len(stale), 100):
        ids = ",".join(stale[start:start + 100])
        delete = urllib.request.Request(f"{endpoint}?id=in.({ids})", headers=headers, method="DELETE")
        urllib.request.urlopen(delete, timeout=30).close()
    return len(stale)


def main():
    print("=" * 60)
    print("🌿 MEDICORE AI — SEEDING KATALOG OBAT (HYBRID FTS + VECTOR)")
    print("=" * 60)

    env = load_env()
    sb_url = env.get("SUPABASE_URL")
    sb_key = secret_key_from_env(env)
    gemini_key = env.get("GEMINI_API_KEY")

    json_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "seed_medicines.json")
    if not os.path.exists(json_path):
        print(f"❌ File {json_path} tidak ditemukan!")
        sys.exit(1)

    with open(json_path, "r", encoding="utf-8") as f:
        medicines = json.load(f)

    try:
        validate_medicine_dataset(medicines)
        validate_runtime_credentials(sb_url, sb_key, gemini_key)
    except ValueError:
        print("❌ Seeding obat dibatalkan: dataset atau kredensial tidak memenuhi kontrak.")
        sys.exit(2)

    total = len(medicines)
    print(f"📦 Total data obat resmi yang dimuat: {total} obat.")
    print("🔄 Menghasilkan Vektor Embedding Gemini (768 dim) per obat...")

    processed_records = []

    for i, med in enumerate(medicines, 1):
        # Format teks representasi semantik untuk pencarian ngobrol
        brand_str = ", ".join(med.get("brand_names", []))
        semantic_text = (
            f"Nama Obat: {med['generic_name']}. Merk: {brand_str}. "
            f"Golongan: {med['drug_class']}. Indikasi Klinis: {med['indication']}. "
            f"Dosis Standar: {med['standard_dosage']}. Peringatan: {med['warnings']}"
        )

        embedding = get_gemini_embedding(semantic_text, gemini_key)
        
        record = {
            "generic_name": med["generic_name"],
            "brand_names": med["brand_names"],
            "drug_class": med["drug_class"],
            "indication": med["indication"],
            "standard_dosage": med["standard_dosage"],
            "contraindications": med["contraindications"],
            "warnings": med["warnings"],
            "online_search_query": med["online_search_query"],
            "is_prescription_required": med["is_prescription_required"]
        }

        if not is_valid_embedding(embedding):
            print(f"❌ Embedding tidak valid untuk {med['generic_name']}; tidak ada data yang diunggah.")
            sys.exit(1)
        record["embedding"] = embedding
        record["embedding_model"] = "gemini-embedding-001"
        record["bpom_registration_number"] = med["bpom_registration_number"]
        record["source_url"] = med["source_url"]
        record["clinical_source_url"] = med["clinical_source_url"]
        record["is_verified"] = True
        record["verified_at"] = med["verified_at"]
        record["registration_expires_at"] = med["registration_expires_at"]

        processed_records.append(record)
        print(f"   [{i}/{total}] ✅ {med['generic_name']} -> Vektor {len(embedding)} dim")
        # Jeda ringan untuk mencegah rate limit 15 RPM free tier
        time.sleep(0.5)

    print("\n🚀 Mengirim seluruh data ke database Supabase...")
    # Kirim dalam batch 10 record. Kegagalan parsial harus terlihat sebagai job gagal.
    success_count, failed = upload_batches(processed_records, sb_url, sb_key)

    print("\n" + "=" * 60)
    print(f"{'❌' if failed else '✅'} HASIL SEEDING: {success_count}/{total} obat berhasil masuk ke Supabase.")
    print("=" * 60)
    if failed or success_count != total:
        sys.exit(1)
    removed = prune_unlisted(medicines, sb_url, sb_key)
    print(f"🧹 {removed} baris obat di luar dataset dihapus.")

if __name__ == "__main__":
    main()
