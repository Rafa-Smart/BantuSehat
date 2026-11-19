"""
MediCore AI — Skrip Seeding Korpus Pengetahuan Manajemen Luka & First Aid Kemenkes RI
(PNPK Luka Bakar Kemenkes RI, KMK 1186/2022, & Protokol Profilaksis Tetanus)
- Menghasilkan vektor 768 dimensi via Gemini gemini-embedding-001
- SHA-256 deduplication
- Batch upsert ke Supabase PostgreSQL medical_knowledge
"""

import hashlib
import json
import os
import sys
import time
import urllib.error
import urllib.request
from supabase_api_keys import secret_key_from_env, service_headers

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

def compute_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()

def get_gemini_embedding(text: str, api_key: str):
    endpoint = "https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-001:embedContent"
    payload = {
        "content": {"parts": [{"text": text}]},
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
                print(f"   [Rate Limit 429] Jeda 3 detik (Percobaan {attempt+1}/3)...")
                time.sleep(3)
            else:
                print(f"   [Error Gemini] HTTP {e.code}; detail disembunyikan.")
                break
        except Exception as e:
            print(f"   [Exception] {type(e).__name__}; detail disembunyikan.")
            time.sleep(2)
    return None

def upsert_to_supabase(records, supabase_url, supabase_key):
    endpoint = f"{supabase_url}/rest/v1/medical_knowledge?on_conflict=content_hash"
    headers = {**service_headers(supabase_key), "Prefer": "resolution=merge-duplicates"}
    data_bytes = json.dumps(records).encode("utf-8")
    req = urllib.request.Request(endpoint, data=data_bytes, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status in (200, 201, 204)
    except urllib.error.HTTPError as e:
        print(f"❌ Supabase HTTP {e.code}; detail disembunyikan.")
        return False
    except Exception as e:
        print(f"❌ Supabase exception {type(e).__name__}; detail disembunyikan.")
        return False

WOUND_KNOWLEDGE_CHUNKS = [
    {
        "disease_name": "Tata Laksana Kedaruratan Luka Bakar Akut",
        "icd_10_code": "T30.0",
        "topic_category": "tatalaksana_luka_kemenkes",
        "source_title": "Pedoman Nasional Pelayanan Kedokteran (PNPK) Tata Laksana Luka Bakar Kemenkes RI",
        "source_chapter": "Bab II: Pertolongan Pertama dan Resusitasi Awal Luka Bakar",
        "page_number": 12,
        "source_url": "https://kemkes.go.id/pnpk-tatalaksana-luka-bakar-kemenkes",
        "content": (
            "Pertolongan pertama luka bakar akut Kemenkes RI: Segera singkirkan sumber panas dan dinginkan "
            "dengan air bersih mengalir bersuhu ruang (15-25 derajat Celcius) selama 15-20 menit. "
            "Jangan menggunakan air es atau kompres es batu karena memicu vasokonstriksi mendadak, hipotermia, "
            "dan iskemia dermal sekunder yang memperdalam kerusakan luka. "
            "Lepuhan (bula) pada luka bakar derajat 2 TIDAK BOLEH dipecahkan secara sengaja karena lapisan epidermis "
            "tersebut bertindak sebagai pelindung biologis steril alami terbaik terhadap invasi kuman. "
            "Luka bakar derajat 3 (kulit kaku putih lilin atau hitam arang) dan luka bakar derajat 2 luas (>10% TBSA) "
            "wajib segera dirujuk ke IGD RS terdekat untuk resusitasi cairan formula Parkland."
        )
    },
    {
        "disease_name": "Protokol Profilaksis Tetanus Luka Terkontaminasi",
        "icd_10_code": "A35",
        "topic_category": "tatalaksana_luka_kemenkes",
        "source_title": "Petunjuk Teknis Pencegahan dan Imunisasi Profilaksis Tetanus Kemenkes RI",
        "source_chapter": "Bab III: Penanganan Luka Rawan Tetanus di Faskes",
        "page_number": 25,
        "source_url": "https://kemkes.go.id/juknis-profilaksis-tetanus-kemenkes",
        "content": (
            "Kategori luka rawan tetanus (tetanus-prone wound) menurut standar Kemenkes RI dan WHO meliputi: "
            "1. Luka tusuk (puncture wound) oleh paku, kawat berkarat, duri, serpihan kayu, atau jarum kotor. "
            "2. Luka robek atau luka bakar yang terkontaminasi tanah, feses, debu, liur binatang, atau bahan organik. "
            "3. Luka dengan jaringan devitalisasi/nekrotik yang terbentuk lebih dari 6 jam sebelum pembersihan. "
            "Protokol tatalaksana: Pasien wajib diberikan pembersihan luka (debridemen antiseptik) dan evaluasi "
            "riwayat vaksinasi dalam rentang waktu <24 jam. Jika imunisasi terakhir >5 tahun atau tidak lengkap, "
            "berikan 1 dosis Vaksin Tetanus Toxoid (TT) 0.5 mL IM intramuskular bersama Human Tetanus Immunoglobulin (HTIG 250 IU) "
            "atau Anti-Tetanus Serum (ATS 1500-3000 IU) di sisi tubuh yang berbeda."
        )
    },
    {
        "disease_name": "Perawatan Luka Akut dan Sayat Faskes Primer",
        "icd_10_code": "T14.1",
        "topic_category": "tatalaksana_luka_kemenkes",
        "source_title": "Panduan Praktik Klinis Dokter Faskes Primer KMK No. HK.01.07/MENKES/1186/2022",
        "source_chapter": "Bab IV: Keterampilan Klinis - Perawatan Luka dan Penjahitan",
        "page_number": 88,
        "source_url": "https://kemkes.go.id/kmk-1186-2022-ppk-faskes-primer",
        "content": (
            "Tata laksana luka sayat bersih menurut KMK 1186/2022: "
            "1. Kontrol hemostasis: Lakukan penekanan langsung (direct pressure) dengan kassa steril selama 5-10 menit. "
            "2. Irigasi luka: Cuci luka menggunakan cairan fisiologis steril (NaCl 0.9%) bertekanan lembut untuk membuang partikel asing. "
            "Penggunaan alkohol 70% atau hidrogen peroksida (H2O2) pekat dilarang langsung pada dasar jaringan terbuka "
            "karena bersifat sitotoksik dan membunuh fibroblas yang sedang menyembuhkan luka. "
            "3. Indikasi penjahitan (hecting): Luka sayat yang menganga lebih dari 0.5 cm atau luka di wajah/sendi wajib dijahit "
            "dalam periode emas (golden period) 6-8 jam pasca trauma untuk meminimalkan bekas luka dan risiko infeksi."
        )
    },
    {
        "disease_name": "Prinsip Perawatan Luka Modern (Moist Wound Healing)",
        "icd_10_code": "Z48.0",
        "topic_category": "tatalaksana_luka_kemenkes",
        "source_title": "Modul Standar Perawatan Luka Komprehensif Kemenkes RI",
        "source_chapter": "Bab I: Fisiologi Penyembuhan Luka dan Terapi Kelembapan Seimbang",
        "page_number": 14,
        "source_url": "https://kemkes.go.id/modul-standar-perawatan-luka-kemenkes",
        "content": (
            "Prinsip dasar moist wound healing (penyembuhan luka berbasis kelembapan seimbang) Kemenkes: "
            "Menjaga lingkungan luka tetap lembap (moist) mempercepat epitelisasi sel 2 hingga 3 kali lipat lebih cepat "
            "dibandingkan membiarkan luka kering terbuka. Lingkungan lembap memfasilitasi migrasi faktor pertumbuhan (growth factors), "
            "mencegah kematian seluler permukaan, dan memicu lisis jaringan mati secara alami (autolytic debridement). "
            "Gunakan balutan primer steril yang menyerap eksudat berlebih tanpa menempel pada dasar luka (non-adherent dressing), "
            "lalu tutupi dengan balutan sekunder kassa bersih. Ganti balutan bila kassa tampak basah atau kotor."
        )
    },
    {
        "disease_name": "Katalog Mitos vs Fakta Penanganan Luka Bakar Indonesia",
        "icd_10_code": "Z71.8",
        "topic_category": "tatalaksana_luka_kemenkes",
        "source_title": "Pedoman Edukasi Pertolongan Pertama Gawat Darurat (PPGD) Kemenkes RI",
        "source_chapter": "Bab VI: Kesalahan Fatal Pertolongan Pertama pada Kecelakaan Rumah Tangga",
        "page_number": 42,
        "source_url": "https://p2ptm.kemkes.go.id/edukasi-mitos-fakta-pertolongan-pertama",
        "content": (
            "Edukasi anti-mitos Kemenkes RI mengenai penanganan luka bakar di masyarakat: "
            "1. MITOS: Mengoleskan pasta gigi (odol) dapat mendinginkan luka bakar. "
            "FAKTA MEDIS: Pasta gigi mengandung kalsium, mint/mentol, dan zat abrasif keras yang mengiritasi luka, "
            "memerangkap panas di bawah kulit, serta menjadi sarang bakteri pembusuk yang menyebabkan infeksi berat. "
            "2. MITOS: Mengoleskan kecap, minyak goreng, atau mentega. "
            "FAKTA MEDIS: Lapisan minyak/lemak menahan suhu panas tinggi di dalam jaringan dermis sehingga kerusakan luka bakar meluas dan bertambah dalam. "
            "3. MITOS: Menaburkan serbuk kopi bubuk atau tepung beras. "
            "FAKTA MEDIS: Butiran partikel asing masuk ke pembuluh darah mikro dan menyulitkan dokter saat membersihkan luka (menimbulkan rasa sakit hebat saat debridemen)."
        )
    }
]

def main():
    print("🚀 Memulai Seeding RAG Panduan Manajemen Luka Kemenkes RI ke Supabase...")
    env = load_env()
    api_key = env.get("GEMINI_API_KEY", "")
    sb_url = env.get("SUPABASE_URL", "")
    sb_key = secret_key_from_env(env)

    if not api_key:
        print("❌ GEMINI_API_KEY tidak ditemukan!")
        sys.exit(1)
    if not sb_url or not sb_key:
        print("❌ SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi untuk menjalankan seed.")
        sys.exit(1)

    upsert_records = []
    for idx, item in enumerate(WOUND_KNOWLEDGE_CHUNKS, 1):
        content_text = item["content"]
        content_hash = compute_hash(content_text)
        print(f"[{idx}/{len(WOUND_KNOWLEDGE_CHUNKS)}] Memproses: {item['disease_name']} ({item['icd_10_code']})...")

        embedding = get_gemini_embedding(content_text, api_key)
        if not embedding or len(embedding) != 768:
            print(f"   ⚠️ Gagal mendapatkan embedding 768-D untuk chunk {idx}, dilewati.")
            continue

        record = {
            "disease_name": item["disease_name"],
            "icd_10_code": item["icd_10_code"],
            "topic_category": item["topic_category"],
            "content_chunk": content_text,
            "source_title": item["source_title"],
            "source_chapter": item["source_chapter"],
            "page_number": item["page_number"],
            "source_url": item["source_url"],
            "license": "Unverified; confirm source terms before use",
            "content_hash": content_hash,
            "embedding": embedding,
            "embedding_model": "gemini-embedding-001",
            # Re-seeding edited text must never preserve an earlier approval.
            "clinical_review_status": "unreviewed",
            "clinical_reviewed_at": None,
            "clinical_reviewed_by": None,
            "clinical_review_notes": None,
        }
        upsert_records.append(record)
        time.sleep(1)

    if upsert_records:
        print(f"\n📦 Mengunggah {len(upsert_records)} chunk pengetahuan luka ke Supabase...")
        success = upsert_to_supabase(upsert_records, sb_url, sb_key)
        if success:
            print("✅ Chunk luka tersimpan sebagai unreviewed; masih perlu pemeriksaan klinis sebelum retrieval.")
        else:
            print("❌ Seeding gagal saat pengunggahan ke Supabase.")
    else:
        print("⚠️ Tidak ada record yang siap diunggah.")

if __name__ == "__main__":
    main()
