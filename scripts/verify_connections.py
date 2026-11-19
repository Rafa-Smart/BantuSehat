"""
MediCore AI — Skrip Verifikasi Koneksi (Pure Standard Library Python)
Memverifikasi:
1. Supabase REST Endpoint & Database Tables
2. Google AI Studio Gemini API Key
"""

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from supabase_api_keys import secret_key_from_env, service_headers

REQUIRED_SCHEMA_CHECKS = {
    "profiles",
    "patient_privacy_consents",
    "privacy_consent_service_permissions",
    "consultations",
    "triage_unknown_urgency",
    "triage_unknown_default",
    "triage_legacy_low_acuity_revoked",
    "consultation_messages",
    "lab_records",
    "patient_reminders",
    "patient_adherence_logs",
    "patient_reminders_rls",
    "patient_adherence_logs_rls",
    "patient_reminders_owner_policy",
    "patient_adherence_logs_owner_policy",
    "skin_records",
    "wound_records",
    "soap_records",
    "medical_knowledge",
    "medicines",
    "healthcare_facilities",
    "pgvector",
    "medical_scans_bucket",
    "medical_rag_rpc",
    "medicine_search_rpc",
    "facility_search_rpc",
    "patient_rate_limit_rpc",
    "patient_rate_limit_pharmacy_bucket",
    "product_data_probe",
}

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

def check_supabase(url, service_key):
    print("\n🔍 [1/2] Menguji Koneksi ke Supabase...")
    if (
        not isinstance(url, str)
        or not isinstance(service_key, str)
        or not service_key.strip()
    ):
        print("❌ URL Supabase atau secret backend belum diatur.")
        return False
    parsed = urllib.parse.urlparse(url.strip())
    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or not parsed.hostname.endswith(".supabase.co")
        or parsed.username
        or parsed.password
        or parsed.port not in (None, 443)
    ):
        print("❌ URL Supabase harus berupa URL proyek HTTPS yang valid.")
        return False
    endpoint = f"{url.rstrip('/')}/rest/v1/rpc/healty_readiness_check"
    headers = service_headers(service_key)
    req = urllib.request.Request(
        endpoint,
        headers=headers,
        data=b"{}",
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as response:
            if response.getcode() != 200:
                print(f"❌ Supabase readiness RPC mengembalikan HTTP {response.getcode()}.")
                return False
            result = json.loads(response.read().decode("utf-8"))
            if not isinstance(result, dict):
                print("❌ Respons readiness Supabase tidak valid.")
                return False
            missing = sorted(REQUIRED_SCHEMA_CHECKS - result.keys())
            incomplete = sorted(
                name for name in REQUIRED_SCHEMA_CHECKS
                if result.get(name) is not True
            )
            if missing or incomplete:
                details = sorted(set(missing + incomplete))
                print("❌ Skema Supabase belum lengkap: " + ", ".join(details))
                return False
            print("✅ Supabase terhubung dan seluruh kontrak skema inti lulus.")
            return True
    except urllib.error.HTTPError as e:
        print(f"❌ Supabase readiness RPC gagal dengan HTTP {e.code}.")
        if e.code == 404:
            print("   👉 Jalankan baseline dan seluruh migration sesuai runbook Supabase.")
        return False
    except Exception as e:
        print(f"❌ Pemeriksaan Supabase gagal ({type(e).__name__}); detail disembunyikan.")
        return False

def check_gemini(api_key):
    print("\n🔍 [2/2] Menguji Koneksi ke Google AI Studio (Gemini)...")
    if not isinstance(api_key, str) or not api_key.strip():
        print("❌ GEMINI_API_KEY belum diatur.")
        return False
    try:
        page_token = None
        capabilities = {}
        for _ in range(5):
            query = {"pageSize": "1000"}
            if page_token:
                query["pageToken"] = page_token
            endpoint = "https://generativelanguage.googleapis.com/v1beta/models?" + urllib.parse.urlencode(query)
            req = urllib.request.Request(endpoint, headers={"x-goog-api-key": api_key}, method="GET")
            with urllib.request.urlopen(req, timeout=10) as response:
                data = json.loads(response.read().decode("utf-8"))
                raw_models = data.get("models") if isinstance(data, dict) else None
                if not isinstance(raw_models, list):
                    print("❌ Gemini tidak mengembalikan daftar model yang valid.")
                    return False
                for model in raw_models:
                    if isinstance(model, dict) and isinstance(model.get("name"), str):
                        name = model["name"].removeprefix("models/")
                        methods = model.get("supportedGenerationMethods", [])
                        capabilities[name] = set(methods) if isinstance(methods, list) else set()
                page_token = data.get("nextPageToken")
                if not page_token:
                    break
        configured = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").removeprefix("models/")
        chats = dict.fromkeys((configured, "gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest"))
        # Keep in sync with the app/RAG's fixed 768-dimension embedding contract.
        embedding = "gemini-embedding-001"
        if not any("generateContent" in capabilities.get(model, set()) for model in chats):
            print("❌ Tidak ada model Gemini yang mendukung generateContent untuk chatbot.")
            return False
        if "embedContent" not in capabilities.get(embedding, set()):
            print("❌ Model embedding Gemini yang dikonfigurasi tidak mendukung embedContent.")
            return False
        print("✅ Gemini terhubung; model chatbot dan embedding mendukung metode yang dibutuhkan.")
        return True
    except urllib.error.HTTPError as e:
        print(f"❌ Gemini API mengembalikan HTTP {e.code}; detail disembunyikan.")
        return False
    except Exception as e:
        print(f"❌ Pemeriksaan Gemini gagal ({type(e).__name__}); detail disembunyikan.")
        return False

if __name__ == "__main__":
    env = load_env()
    sb_url = env.get("SUPABASE_URL")
    sb_key = secret_key_from_env(env)
    gemini_key = env.get("GEMINI_API_KEY")

    sb_ok = check_supabase(sb_url, sb_key)
    gem_ok = check_gemini(gemini_key)

    print("\n" + "="*50)
    if sb_ok and gem_ok:
        print("✅ Endpoint Supabase, kontrak skema inti, dan katalog model Gemini dapat diakses.")
        print("   Ini bukan verifikasi lengkap fitur, isi data, atau kesiapan klinis.")
    else:
        print("ℹ️ Beberapa pengecekan memerlukan perhatian di atas.")
    print("="*50)
