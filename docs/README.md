# Indeks Dokumentasi BantuSehat

Pintu masuk ke seluruh dokumen teknis. Gambaran produk, cara menjalankan, dan galeri tampilan ada di [`README.md`](../README.md) di akar repositori.

> Status dokumen: **Aktif** (mencerminkan kode saat ini), **Panduan** (cara kerja), atau **Riwayat** (catatan proses yang sengaja disimpan, bisa berbeda dari kode terbaru).

---

## 1. Mulai dari sini

| Untuk | Dokumen | Status |
|---|---|---|
| Juri dengan waktu 10 menit | [`REVIEWER_GUIDE.md`](REVIEWER_GUIDE.md) | Aktif |
| Bukti per kriteria penilaian (9 berkas) | [`rubric/`](rubric) | Aktif |
| Akun demo untuk mencoba produksi | [`akun-demo-juri.md`](akun-demo-juri.md) | Aktif |
| Arsitektur dan aturan lapisan | [`../ARCHITECTURE.md`](../ARCHITECTURE.md), [`CODING_STANDARDS.md`](CODING_STANDARDS.md) | Aktif |
| Daftar fitur dan urutan demo | [`../DEMO_FEATURE_LIST.md`](../DEMO_FEATURE_LIST.md), [`DEMO_VIDEO_FLOW.md`](DEMO_VIDEO_FLOW.md) | Panduan |

## 2. Sembilan kriteria penilaian

| # | Kriteria | Bobot | Dokumen |
|---|---|:---:|---|
| 1 | Logika Code | 15% | [`rubric/01-logic.md`](rubric/01-logic.md) |
| 2 | User Interface | 15% | [`rubric/02-ui-ux.md`](rubric/02-ui-ux.md) |
| 3 | Keamanan Aplikasi | 10% | [`rubric/03-security.md`](rubric/03-security.md) |
| 4 | Easy Development | 10% | [`rubric/04-easy-development.md`](rubric/04-easy-development.md) |
| 5 | Kreativitas Ide | 10% | [`rubric/05-creativity.md`](rubric/05-creativity.md) |
| 6 | Performa Sistem | 10% | [`rubric/06-performance.md`](rubric/06-performance.md) |
| 7 | Pengetahuan Dasar Code | 10% | [`rubric/07-technical-knowledge.md`](rubric/07-technical-knowledge.md) |
| 8 | Penggunaan Database | 10% | [`rubric/08-database.md`](rubric/08-database.md), [`database/ERD.md`](database/ERD.md) |
| 9 | Kerapihan Code | 10% | [`rubric/09-code-quality.md`](rubric/09-code-quality.md) |

## 3. Menjalankan dan mengoperasikan

| Dokumen | Isi | Status |
|---|---|---|
| [`LOCAL_DOCKER.md`](LOCAL_DOCKER.md) | Stack lokal satu perintah | Panduan |
| [`../RUNBOOK.md`](../RUNBOOK.md) | Operasi harian, deploy, CI | Panduan |
| [`NEW_SUPABASE_PROJECT_SETUP.md`](NEW_SUPABASE_PROJECT_SETUP.md) | Menyiapkan proyek Supabase baru | Panduan |
| [`AI_KEY_ROTATION.md`](AI_KEY_ROTATION.md) | Rotasi kunci AI | Panduan |
| [`NOTIFICATION_ROLLOUT.md`](NOTIFICATION_ROLLOUT.md) | Mengaktifkan pengingat dan notifikasi | Panduan |
| [`COMMUNITY_CONSULTATION_SETUP.md`](COMMUNITY_CONSULTATION_SETUP.md) | Komunitas dan konsultasi video | Panduan |
| [`../mobile/README.md`](../mobile/README.md) | Aplikasi Android: build, rilis, penandatanganan | Panduan |

## 4. Fitur dan perilaku produk

| Dokumen | Isi | Status |
|---|---|---|
| [`SOAP_SHARING.md`](SOAP_SHARING.md) | Berbagi SOAP lewat QR dan konsultasi video | Aktif |
| [`soap-keputusan-desain.md`](soap-keputusan-desain.md) | Keputusan desain grup, nama, dan konteks chat SOAP | Aktif |
| [`alur-pengingat.md`](alur-pengingat.md) | Alur pengingat dari kode | Aktif |
| [`PANDUAN_BAHASA_PASIEN.md`](PANDUAN_BAHASA_PASIEN.md) | Gaya bahasa untuk pasien | Panduan |
| [`FEATURE-PARITY.md`](FEATURE-PARITY.md) | Paritas fitur web dan Flutter | Aktif |
| [`mobile-access-map.md`](mobile-access-map.md), [`mobile-web-parity-inventory.md`](mobile-web-parity-inventory.md), [`mobile-parity-tracker.md`](mobile-parity-tracker.md) | Peta akses dan inventaris paritas | Aktif |

## 5. Klinis dan data

| Dokumen | Isi | Status |
|---|---|---|
| [`SCREENING_METHODOLOGY_AND_REFERENCES.md`](SCREENING_METHODOLOGY_AND_REFERENCES.md) | Metode, rujukan, dan batas validasi skrining | Aktif |
| [`clinical-triage-scope.md`](clinical-triage-scope.md) | Lingkup dan gerbang rilis triase otomatis | Aktif |
| [`clinical-rag-review.md`](clinical-rag-review.md) | Gerbang tinjauan korpus RAG | Aktif |
| [`woundscan-safety-sources.md`](woundscan-safety-sources.md) | Sumber dan batas P3K WoundScan | Aktif |
| [`data-provenance-and-rollout.md`](data-provenance-and-rollout.md) | Asal data dan rencana rilis | Aktif |
| [`integrations/`](integrations) | SATUSEHAT (nonaktif bawaan), sumber data publik | Aktif |
| [`eval/REPORT.md`](eval/REPORT.md) | Protokol evaluasi ketepatan jawaban. **Belum dijalankan oleh penelaah klinis** | Aktif |

## 6. Keamanan

Mulai dari [`security/README.md`](security/README.md): [`threat-model.md`](security/threat-model.md), [`PATIENT_AUTH_SETUP.md`](security/PATIENT_AUTH_SETUP.md), [`PROMPT-INJECTION-CASES.md`](security/PROMPT-INJECTION-CASES.md), [`AUDIT-2026-12-19.md`](security/AUDIT-2026-12-19.md), [`TRACKING.md`](security/TRACKING.md).

## 7. Riwayat proses (boleh berbeda dari kode terbaru)

Disimpan sebagai jejak keputusan dan audit, bukan spesifikasi saat ini.

| Dokumen | Catatan |
|---|---|
| [`tasks/`](tasks) | Rencana kerja awal (Oktober sampai November 2026). Beberapa butir, misalnya TFLite on-device, kemudian diganti. Kondisi terkini ada di README dan rubrik |
| [`PROGRESS.md`](PROGRESS.md), [`EXECUTION_ROADMAP_TESSTTT.md`](EXECUTION_ROADMAP_TESSTTT.md) | Catatan kemajuan dan roadmap audit |
| [`audit-remediation-2026-11-28.md`](audit-remediation-2026-11-28.md), [`FLUTTER_FUNCTIONAL_AUDIT.md`](FLUTTER_FUNCTIONAL_AUDIT.md), [`LANDING_COPY_AUDIT.md`](LANDING_COPY_AUDIT.md) | Audit per tanggal |
| [`RESTORE_POINT.md`](RESTORE_POINT.md) | Titik kembali sebelum perubahan performa (23 Desember 2026) |
| [`health-screening/`](health-screening), [`design/`](design) | Rencana implementasi dan desain |
| [`archive/`](archive) | Blueprint perencanaan November 2026 |

## 8. Tangkapan layar

[`screenshots/`](screenshots) berisi gambar yang sudah dioptimalkan (lebar 400 px untuk ponsel, 960 px untuk web). Galeri lengkap dengan keterangan ada di bagian bawah [`../README.md`](../README.md#galeri-tampilan-aplikasi).

---

## Memeriksa dokumentasi

```bash
python3 scripts/verify_docs.py          # tautan, angka (modul, pertanyaan), dan gambar README
python3 scripts/generate_erd.py --check # ERD sesuai skema SQL
```

Keduanya berjalan di CI (job `docs`), sehingga dokumen yang basi menggagalkan build.
