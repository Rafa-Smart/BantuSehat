# Temuan bug lama di backend (ditemukan saat refactor, belum diperbaiki)

Refactor Clean Architecture backend (rencana `2026-12-11-clean-architecture-backend.md`) wajib tidak mengubah perilaku apa pun. Karena itu bug yang ditemukan di bawah ini **sengaja tidak diperbaiki**. Setiap perilaku dikunci oleh tes characterization di `backend/tests/characterization/`. Saat sebuah bug diperbaiki nanti, golden-nya ikut diperbarui secara sadar, dan tes characterization akan menunjukkan dengan tepat apa yang berubah.

## Chat klinis
- Allowlist URL sitasi tidak berfungsi: kedua cabangnya mengembalikan teks yang sama.
- Balasan red-flag mencetak `"None"` bila hasil triase tidak memuat instruksi darurat.
- Kata kunci skrining dicocokkan sebagai substring (misalnya `"tb"`, `"isk"`), sehingga bisa menyarankan modul yang salah.
- Aksi SOS dikirim dengan `href='/sos'`, padahal web dan Android hanya menerima `/app/...` atau `tel:119`.

## Preview dan rekam SOAP
- Satuan pada `ref_range` lab tidak dibuang (`"12 - 16  g/dL "`).
- `created_at` memakai nama bulan yang bergantung pada locale. Ada juga dua panggilan `datetime.now()` yang bisa jatuh di dua tanggal berbeda tepat tengah malam.
- Masking NIK selalu bernilai konstan `"Belum tersedia"`, karena NIK tidak pernah dibaca.
- Baris skrining yang rusak menimbulkan `KeyError` (HTTP 500).
- `save_to_soap`: kombinasi skrining dan konsultasi dengan urgensi tidak valid menghasilkan urgensi `"red"` tetapi `is_emergency` bernilai `False`.
- Renderer HTML tidak meng-escape `record_number`, `created_at`, dan hash integritas.
- Validator mewajibkan `estimated_days` luka bertipe string, sedangkan renderer menerima tipe lain.

## Scanner
- Semua kunci luka yang mengandung `"burn"` mendapat langkah pertolongan pertama untuk luka bakar derajat 3.
- Argumen `tetanus_risk` pada `generate_first_aid_steps` tidak dipakai.
- Teks triase risiko RENDAH untuk kulit tidak pernah tercapai, karena diameter selalu `None`.

## Lab / OCR
- Baris dengan alias pendek sebelum penanda dan alias panjang sesudahnya (misalnya `"Hb 14 g/dL normal Hemoglobin (12 - 16)"`) memakai rentang dewasa dari kamus, bukan rentang yang tercetak. Untuk usia anak, baris seperti ini memicu `ValueError`.

## Radar dan obat
- Tautan beli BPOM (`k24klik_url`, `goapotik_url`) selalu `None`, dan `can_purchase_online` selalu `False`.
- Normalisasi nama obat mengubah huruf non-ASCII dan `µ` menjadi pemisah (`'ibu µg 5 µg'` menjadi `'ibu g 5 g'`).

## Notifikasi, SOS, komunitas
- Tanpa dose repo, `has_dispatch_record` dipanggil tanpa `phase`, dan `record_dispatch` mengirim kwargs yang tidak dideklarasikan port.
- Waktu pada pesan SOS memakai zona waktu server dan `%b` yang bergantung pada locale. Akurasi dibulatkan dengan banker's rounding (2,5 menjadi 2).
- Sinkronisasi pengingat tanpa `scheduled_date` tidak mengonversi waktu ke zona waktu pasien.
- Urutan feed "hot" memicu `TypeError` bila ada `created_at` tanpa zona waktu.
- Error saat menghitung komentar, menyimpan post, dan menyukai komentar ditelan diam-diam.
- Satu kegagalan pengiriman pengingat menghentikan seluruh proses dispatch.

## Skrining, triase, profil
- `EvaluateTriageUseCase.execute` hanya bisa menghasilkan RED atau UNKNOWN. GREEN dan YELLOW tidak pernah tercapai.
- Urutan `invalid_question_ids` bergantung pada hash seed Python, sehingga isi error API tidak deterministik.
- Modul skrining tanpa ambang `"high"` memicu `KeyError`.
- Jawaban berupa list untuk pertanyaan pilihan tunggal memicu `TypeError`.
- Repositori triase melaporkan kegagalan dengan `print`, bukan logging.
- Payload profil hasil dekripsi yang bukan dict memicu `AttributeError` yang tidak dibungkus.
