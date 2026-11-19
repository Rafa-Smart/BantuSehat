"""
MediCore AI — Skrip Seeding Korpus Pengetahuan Kanker & Lesi Kulit Kemenkes RI & PERDOSKI
(PNPK Tata Laksana Kanker Kulit Kemenkes RI & Panduan Skrining ABCDE PERDOSKI)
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

SKIN_KNOWLEDGE_CHUNKS = [
    {
        "disease_name": "Melanoma Maligna Kulit",
        "icd_10_code": "C43.9",
        "topic_category": "skrining_kanker_kulit",
        "source_title": "Pedoman Nasional Pelayanan Kedokteran (PNPK) Kanker Kulit Kemenkes RI",
        "source_chapter": "Bab II: Diagnosis dan Klasifikasi Klinis Melanoma Maligna",
        "page_number": 18,
        "source_url": "https://kemkes.go.id/pnpk-tatalaksana-kanker-kulit-kemenkes",
        "content": (
            "Melanoma maligna adalah keganasan melanosit kulit dengan tingkat fatalitas tertinggi. "
            "Kriteria triase rujukan Kemenkes: jika lesi menunjukkan asimetri sumbu (A), batas tepi tidak rata/bergerigi (B), "
            "variasi warna hitam-coklat-kemerahan (C), diameter > 6 mm (D), dan evolusi pembesaran/gatal/berdarah (E), "
            "faskes tingkat pertama (Puskesmas) WAJIB merujuk segera ke Sp.DVE atau Pusat Kanker Nasional (RS Kanker Dharmais) "
            "dalam waktu maksimal 3-7 hari untuk biopsi eksisi kuratif dengan batas sayatan aman (safety margin 1-2 cm). "
            "Biopsi insisi, kauterisasi, atau manipulasi mandiri dilarang keras karena memicu diseminasi sel ganas."
        )
    },
    {
        "disease_name": "Karsinoma Sel Basal (Basal Cell Carcinoma)",
        "icd_10_code": "C44.9",
        "topic_category": "skrining_kanker_kulit",
        "source_title": "Panduan Praktik Klinis Dermatologi dan Venereologi PERDOSKI",
        "source_chapter": "Bab IV: Tumor Ganas Kulit Non-Melanoma",
        "page_number": 64,
        "source_url": "https://perdoski.id/panduan-klinis-kanker-kulit-perdoski",
        "content": (
            "Karsinoma Sel Basal (BCC) adalah kanker kulit paling umum akibat paparan radiasi ultraviolet kronis. "
            "Manifestasi klinis khas berupa nodul translusen/pearly nodule dengan telangiektasia (pembuluh darah halus melebar), "
            "tepi meninggi menggulung (rolled border), atau ulkus dangkal di wajah/leher yang sulit sembuh (ulcus rodens). "
            "Meskipun angka metastasis rendah (<0.1%), BCC sangat destruktif secara lokal terhadap kartilago dan tulang. "
            "Tatalaksana standar: rujukan terencana ke Sp.DVE untuk evaluasi bedah mikrografi Mohs atau bedah eksisi."
        )
    },
    {
        "disease_name": "Keratosis Aktinik (Lesi Pra-Kanker Kulit)",
        "icd_10_code": "L57.0",
        "topic_category": "skrining_kanker_kulit",
        "source_title": "Panduan Praktik Klinis Dermatologi dan Venereologi PERDOSKI",
        "source_chapter": "Bab III: Kelainan Kulit Pra-Kanker & Keratosis Aktinik",
        "page_number": 52,
        "source_url": "https://perdoski.id/panduan-klinis-kanker-kulit-perdoski",
        "content": (
            "Keratosis Aktinik (Actinic Keratosis / AK) adalah lesi pra-kanker intraepidermal berkarakteristik makula eritematosa "
            "dengan skuama kasar seperti amplas di area tubuh terpapar matahari (wajah, dahi, telinga, punggung tangan). "
            "Sekitar 5-10% lesi keratosis aktinik yang tidak diobati dapat berkembang menjadi Karsinoma Sel Skuamosa invasif. "
            "Tatalaksana lini pertama mencakup krioterapi nitrogen cair, krim fluorouracil (5-FU) topikal, dan fototerapi dinamis. "
            "Pasien diwajibkan menggunakan tabir surya broad spectrum SPF minimal 30 atau 50 setiap 2-3 jam saat beraktivitas luar ruangan."
        )
    },
    {
        "disease_name": "Metode Evaluasi ABCDE Skrining Kanker Kulit",
        "icd_10_code": "Z12.83",
        "topic_category": "skrining_kanker_kulit",
        "source_title": "Pedoman Penapisan Dini Kanker Kulit Direktorat P2PTM Kemenkes RI",
        "source_chapter": "Bab I: Edukasi Deteksi Dini Kanker Kulit untuk Masyarakat dan FKTP",
        "page_number": 9,
        "source_url": "https://p2ptm.kemkes.go.id/kanker-kulit-metode-abcde",
        "content": (
            "Panduan Kemenkes RI untuk masyarakat dalam membedakan tahi lalat normal vs lesi ganas: "
            "A - Asymmetry: Satu sisi lesi tidak sama dengan sisi lainnya jika ditarik garis lurus tengah. "
            "B - Border: Tepi tahi lalat tidak rata, berlekuk, bergerigi, atau kabur menyatu dengan kulit normal. "
            "C - Color: Terdapat variasi warna beragam dalam satu lesi (hitam pekat, coklat, merah muda, biru kelabu). "
            "D - Diameter: Ukuran lesi lebih besar dari 6 milimeter (diameter penghapus pensil). "
            "E - Evolving: Tahi lalat mengalami perubahan ukuran, bentuk, ketebalan, atau disertai keluhan gatal, nyeri, dan mudah berdarah."
        )
    },
    {
        "disease_name": "Proteksi Sinar Ultraviolet dan Fotoproteksi Kulit",
        "icd_10_code": "Z77.12",
        "topic_category": "skrining_kanker_kulit",
        "source_title": "Pedoman Promosi Kesehatan & Pencegahan Kanker Kulit Kemenkes RI",
        "source_chapter": "Bab V: Fotoproteksi Lingkungan Tropis Indonesia",
        "page_number": 31,
        "source_url": "https://kemkes.go.id/pencegahan-kanker-kulit-uv-protection",
        "content": (
            "Radiasi Ultraviolet A (UVA) dan Ultraviolet B (UVB) merupakan faktor risiko utama mutagenik DNA melanosit. "
            "Rekomendasi fotoproteksi Kemenkes RI untuk iklim tropis: "
            "1. Hindari paparan langsung sinar matahari pada indeks UV puncak (pukul 10.00 hingga 15.00). "
            "2. Gunakan tabir surya berspektrum luas (broad-spectrum) dengan SPF minimal 30 (PA+++) dioleskan 15-30 menit sebelum terpapar. "
            "3. Lakukan pengolesan ulang (reapplication) setiap 2 jam atau setelah berkeringat banyak/berenang. "
            "4. Gunakan pelindung fisik: topi bertepi lebar, kacamata hitam anti-UV, dan pakaian tertutup berbahan tenun rapat."
        )
    }
]

def main():
    print("🚀 Memulai Seeding RAG Panduan Kanker Kulit & PERDOSKI ke Supabase...")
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
    for idx, item in enumerate(SKIN_KNOWLEDGE_CHUNKS, 1):
        content_text = item["content"]
        content_hash = compute_hash(content_text)
        print(f"[{idx}/{len(SKIN_KNOWLEDGE_CHUNKS)}] Memproses: {item['disease_name']} ({item['icd_10_code']})...")
        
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
        time.sleep(1) # Rate limit safety

    if upsert_records:
        print(f"\n📦 Mengunggah {len(upsert_records)} chunk pengetahuan ke Supabase...")
        success = upsert_to_supabase(upsert_records, sb_url, sb_key)
        if success:
            print("✅ Chunk kulit tersimpan sebagai unreviewed; masih perlu pemeriksaan klinis sebelum retrieval.")
        else:
            print("❌ Seeding gagal saat pengunggahan ke Supabase.")
    else:
        print("⚠️ Tidak ada record yang siap diunggah.")

if __name__ == "__main__":
    main()
