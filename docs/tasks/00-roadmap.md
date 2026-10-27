# 00 — Roadmap & Milestone

Total waktu: ~68 hari (≈ 9,7 minggu). Kerja solo, jadi ada buffer dan scope freeze.

## Timeline

| Minggu | Tanggal (perkiraan) | Fokus | Milestone (bukti selesai) |
|--------|---------------------|-------|---------------------------|
| M1 | 23–29 Okt | Verifikasi riset, setup, DB skema | Semua akun siap, skema SQL jalan, model terverifikasi |
| M2 | 30 Okt–5 Nov | Ingest RAG, skeleton backend | Query RAG mengembalikan chunk + sumber |
| M3 | 6–12 Nov | Backend lab parser, mobile skeleton | Parser lab lulus unit test |
| M4 | 13–19 Nov | Backend triage + red flags, mobile OCR | Wawancara via API berjalan dengan sitasi |
| M5 | 20–26 Nov | Vision (kulit), SOAP report | Endpoint vision + report jalan |
| M6 | 27 Nov–3 Des | Mobile TFLite + chat, web skeleton | Scan kulit offline di HP nyata |
| M7 | 4–10 Des | Farmasi + maps, integrasi mobile penuh | Alur end-to-end di mobile |
| M8 | 11–17 Des | Web, **SCOPE FREEZE 17 Des** | Web fitur inti jalan |
| M9 | 18–24 Des | Testing, evaluasi, keamanan, polishing | Laporan evaluasi, bug P0 = 0 |
| M10 | 25–30 Des | Demo, video, pitch deck, submit | Submit sebelum 30 Des (target submit 28 Des) |

## Aturan Scope
- **Scope freeze 17 Des.** Setelah itu hanya bug fix, evaluasi, dokumentasi.
- Jika terlambat >3 hari di fase P0, potong dulu: rontgen (P2), web fitur tambahan, estimasi harga obat.
- Rontgen dada **tidak masuk MVP** (risiko foto-dari-layar, butuh validasi radiolog).

## Risiko Utama
| Risiko | Dampak | Mitigasi |
|--------|--------|----------|
| Akurasi model kulit pada foto HP buruk (domain shift dermoskopi vs kamera) | Klaim tidak valid | Ukur sendiri, tampilkan sebagai skrining + peringatan, quality gate gambar |
| Kuota/nama model Gemini free tier berubah | Chat putus | Abstraksi provider, cek dokumen resmi, cache respons demo |
| Solo, scope terlalu besar | Tidak selesai | Prioritas P0/P1/P2, scope freeze |
| Lisensi dataset/model (mis. CC-BY-NC) | Masalah etika/hukum | Task verifikasi lisensi di fase 01, cantumkan atribusi |
| Regulasi alat kesehatan | Klaim berlebihan | Posisikan sebagai edukasi/pra-konsultasi, tanpa diagnosis |
