# Referensi repo dan sumber data kesehatan publik

Dokumen ini adalah hasil penyaringan awal, bukan persetujuan otomatis untuk menyalin kode atau data ke produksi. Sampai 10 November 2026, repo berikut belum ditambahkan sebagai dependency dan tidak ada dataset eksternal yang otomatis diimpor ke HEALTY.

## Kandidat

| Sumber | Kegunaan | Lisensi / batasan | Keputusan |
|---|---|---|---|
| [LOINC](https://loinc.org/get/) | Terminologi observasi dan tes laboratorium | Gunakan paket rilis resmi dan patuhi [lisensi serta third-party notices](https://loinc.org/kb/license/). Kode tidak membenarkan alias lokal, unit, rentang rujukan, atau nilai kritis. | Dipakai hanya untuk audit pembanding. `scripts/audit_loinc_release.py` tidak mengubah kamus runtime. |
| [HL7 FHIR](https://github.com/HL7/fhir) | Spesifikasi interoperabilitas klinis | Spesifikasi/proyek resmi; implementasi perlu mengikuti profil dan panduan nasional. | Rujukan desain, bukan dependency runtime. |
| [google/fhir-py](https://github.com/google/fhir-py) | Referensi pustaka FHIR R4 Python | Apache-2.0; repo menyatakan tidak didukung sebagai produk Google. | Kandidat hanya bila model FHIR kompleks dibutuhkan; belum dipasang. |
| [bofandra/satusehat-integration-sdk](https://github.com/bofandra/satusehat-integration-sdk) | Contoh integrasi Python SATUSEHAT komunitas | Apache-2.0 pada repo; komunitas, bukan SDK resmi Kemenkes. Audit kode, dependensi, dan versi sebelum adopsi. | Belum dipasang. HEALTY punya adapter transport kecil yang nonaktif secara default. |
| [MedRAG](https://github.com/gzxiong/MedRAG) dan [MIRAGE](https://github.com/gzxiong/MIRAGE) | Pola eksperimen dan evaluasi RAG medis | Toolkit/benchmark riset; korpus memiliki syarat masing-masing. Biaya dependency dan domain bahasa/negara membatasi pemakaian langsung. | Ambil ide evaluasi saja. Jangan salin korpus ke produksi. |
| [WHO ICD API Python samples](https://github.com/ICD-API/Python-samples) | Contoh akses ICD-11 | Memerlukan API WHO dan kredensial; ICD-11 bukan pengganti otomatis klasifikasi lokal/ICD-10. | Eksplorasi terpisah setelah use case dan pemetaan disetujui. |
| [indonesian_health_basic](https://huggingface.co/datasets/emylton/indonesian_health_basic) | QA kesehatan bahasa Indonesia | CC BY-NC-SA 4.0; batas nonkomersial dan share-alike membuatnya tidak cocok untuk produk komersial tanpa kajian hukum. | Jangan masukkan ke knowledge base produksi. |
| [semantic_class_idn_chqa](https://github.com/ranianhanami/semantic_class_idn_chqa) | Klasifikasi pertanyaan kesehatan Indonesia | Lisensi pemakaian tidak terlihat jelas di repo yang ditinjau. | Jangan salin sebelum pemilik menerbitkan lisensi yang jelas. |
| [Mendeley Alodokter consultation corpus](https://data.mendeley.com/datasets/p8d5bynh3m/1) | Data konsultasi kesehatan historis | Walau metadata menyebut CC-BY, data konsultasi hasil ekstraksi membawa risiko privasi, konteks, dan syarat sumber. | Tidak direkomendasikan untuk RAG produksi. |

## Sumber operasional Indonesia

Untuk lokasi fasilitas, obat, dan layanan Indonesia, prioritaskan sumber resmi Kemenkes/SATUSEHAT/DFO dan BPOM, simpan URL sumber, tanggal pengambilan, versi, cakupan wilayah, dan tanggal verifikasi. Jangan menyimpulkan layanan IGD, jam buka, stok obat, atau status aktif dari nama/jenis fasilitas. Jadwalkan verifikasi dan tampilkan waktu pembaruan kepada pengguna.

## Audit rilis LOINC

Unduh paket resmi LOINC, tinjau syarat lisensinya, lalu arahkan CLI ke `LoincTable.csv`:

```bash
python scripts/audit_loinc_release.py \
  --csv /path/to/official-release/LoincTable.csv \
  --version 2.83 \
  --output /tmp/healty-loinc-audit.json
```

Nomor versi harus sesuai paket yang benar-benar diunduh. Audit mencocokkan kode dan metadata resmi; setiap baris tetap memerlukan telaah klinis manusia, terutama komponen, spesimen, waktu, skala, metode, unit, alias, rentang rujukan, dan nilai panic. File JSON lokal dapat memuat nama yang berlisensi; simpan dan bagikan sesuai ketentuan rilis.

## Evaluasi retrieval RAG

Siapkan JSONL yang ditelaah klinisi berisi `case_id`, pertanyaan sintetis/de-identifikasi `query`, `expected_source_urls`, dan opsional `filter_topic`. Jangan masukkan nama, nomor rekam medis, tanggal lahir, teks mentah pasien, atau data yang dapat diidentifikasi. Contoh format kosong:

```json
{"case_id":"synthetic-001","query":"<pertanyaan sintetis yang ditelaah klinisi>","expected_source_urls":["https://example.org/guideline"]}
```

Jalankan `python scripts/evaluate_rag_retrieval.py --manifest /path/to/cases.jsonl --output /tmp/rag-evaluation.json`. Skrip hanya mengambil sumber, tidak membuat jawaban klinis. `hit_rate_at_k`, `mean_recall_at_k`, dan `mean_reciprocal_rank` mengukur kecocokan sumber pada indeks yang sedang terpasang, bukan kebenaran atau keselamatan jawaban. Simpan baseline per versi embedding, korpus, threshold, dan top-k; perubahan skor perlu ditinjau manual sebelum rilis.
