# Keputusan desain SOAP: grup, nama, dan konteks chat

Dokumen ini mencatat jawaban atas pertanyaan terbuka, disinkronkan dengan kode yang ada per tanggal penulisan. Fitur grup belum dikerjakan.

## Kondisi kode saat ini (fakta)

- `SoapMedicalRecord` adalah satu dokumen. Entri baru ke dokumen yang sama lewat mode `append` (`save_to_soap.py`).
- Payload rekam SOAP dienkripsi saat disimpan (`soap_record_store.py`, `encrypt_payload`).
- `integrity_hash_sha256` dihitung dari isi rekam (`save_to_soap.py`, `soap_preview`).
- Chat menerima `soap_record_id` per permintaan (`chat_schemas.py`, `ChatRequest`). Jika kosong, backend memakai rekam hari ini (WIB) lewat `execute_today`.
- Aturan "satu catatan per hari" hanya ada di UI sebagai default dialog. Backend tidak memaksanya.
- Tidak ada entitas grup atau kolom nama di backend, web, maupun Flutter.

## Jawaban

### 1. Apa itu grup, dan apa itu SOAP?
**Keputusan:** Grup adalah wadah bernama yang berisi beberapa catatan SOAP. Catatan SOAP tetap model yang ada: satu dokumen dengan entri bertanggal.
- Setiap simpan dari wawancara, scan, atau deteksi dini menghasilkan atau menambah satu catatan.
- Satu catatan termasuk tepat satu grup. Ini menjawab "tambah ke grup mana?" tanpa ambigu.
- Ini **tidak** sama dengan "satu SOAP per simpan". Kalau pasien menyimpan dua kali di hari yang sama dengan mode `append`, keduanya masuk satu dokumen. Itu disengaja.

### 2. Apakah aturan satu SOAP per hari tetap berlaku?
**Keputusan:** Tetap, sebagai default UI. Tidak dipaksakan di backend.
- Alasan: aturan ini sudah dipakai web dan Flutter (`3889e7e`), dan pasien masih bisa memilih catatan baru.
- Karena keanggotaan grup melekat pada catatan, catatan hari yang sama otomatis berada di grup yang sama.

### 3. Nama grup dan nama SOAP: plaintext atau terenkripsi?
**Keputusan:** Terenkripsi, dengan mekanisme yang sama seperti payload SOAP.
- Nama seperti "Luka jatuh" adalah data kesehatan.
- Backend tetap mendekripsi saat membangun konteks chat, jadi tidak ada biaya fungsional.
- Penamaan ulang **tidak** diletakkan di payload rekam. Nama disimpan sebagai metadata keanggotaan grup, supaya `integrity_hash_sha256` tidak berubah.

### 4. Konteks chat: per pesan atau per sesi?
**Keputusan:** Per pesan, dikirim eksplisit, seperti `soap_record_id` yang sudah ada.
- Pilihan grup/catatan disimpan sebagai default per percakapan di klien.
- Backend membaca ulang setiap pesan, jadi status terbaru (misalnya "sudah membaik") ikut terbawa.
- Skema saat ini hanya menerima satu `soap_record_id`. Untuk banyak grup perlu daftar, dengan batas jumlah dan batas karakter konteks.

### 5. Skrining lama ikut ke SOAP hari ini?
**Keputusan:** Tidak otomatis. Skrining masuk konteks hanya jika ditautkan ke journey aktif atau dipilih pasien. Ini mengurangi risiko saran IGD dari data lama.

### 6. Keluhan utama di pratinjau
**Keputusan:** Catatan manual pasien menjadi keluhan utama. Sudah diterapkan (`92794c5`, dan sudah di Space `2828c08`).

### 7. Status "sudah sembuh" di grup
**Keputusan:** Tidak ditebak AI dari teks mentah. Setiap grup punya ringkasan status deterministik dari tanggal dan entri terbaru. AI hanya membacanya.

### 8. Landing
**Keputusan:** Dibiarkan seperti sekarang, sesuai permintaan Anda. Belum di-commit.

### 9. Chat dan skrining lama (IGD)
**Keputusan:** Sama dengan poin 5. Ditahan sampai fitur grup dikerjakan.

### 10. Tiga file di Space yang berbeda dari `main` dan PR
**Keputusan:** Dibiarkan. Diselaraskan saat PR #11 di-merge, supaya deploy tidak membawa perubahan OCR/term yang belum di-review.

### 11. Perubahan `subjective.py` di working tree `feat/deteksi-soap-konteks`
**Keputusan:** Dibiarkan. Isinya sama dengan commit `92794c5` di PR. Saat branch digabung, konflik seharusnya nol karena perubahannya identik.

### 12. Konteks chat hanya dari SOAP (2026-12-23)
**Keputusan:** Konteks AI di chat hanya berasal dari grup/rekam SOAP yang dipilih pasien. Berlaku sama di web dan Flutter.
- Konteks "journey" (hasil wawancara/scan/deteksi dini terakhir) tidak lagi otomatis ikut ke chat. Skala nyeri dan durasi dari skrining juga tidak lagi diisi otomatis.
- Semua kartu/pill indikator journey dihapus: banner di shell web, kartu melayang di Flutter, pill "Konteks Aktif", kartu "Lampirkan ringkasan", dan kartu di halaman SOAP.
- Backend tidak lagi memuat "rekam SOAP hari ini" secara diam-diam bila tidak ada id terkirim (`execute_today` dihapus).
- Hasil wawancara/scan masuk ke SOAP lewat tombol "Simpan ke SOAP" di halaman hasil (penjaga simpan-sebelum-keluar tetap). Setelah itu pasien memilihnya sebagai konteks di chat.
- Tes yang mengunci: `backend/tests/unit/test_soap_context_explicit_only.py`, `mobile/test/chat_context_soap_only_test.dart`, golden karakterisasi `web/tests/characterization/golden/chat-screen.json`.

**Pengecualian: tombol konsultasi di halaman hasil.** Tombol "Konsultasi ke Chat AI" di halaman hasil wawancara, deteksi dini, dan pemindaian membawa konteks hasil itu secara otomatis.
- Klien hanya mengirim ID hasil (`result_sources`: screening/measurement/lab/skin/wound). ID-nya sama dengan yang dipakai tombol "Simpan ke SOAP" di halaman tersebut.
- Backend memuat isi lengkap milik pasien lewat `CollectSoapEvidenceUseCase` (semua jawaban skrining, nilai lab, temuan kulit/luka, hasil deteksi dini), lalu `ResolveResultChatContextUseCase` merangkainya menjadi konteks AI dengan batas `SOAP_CONTEXT_LIMIT`. Rekaman milik akun lain ditolak (403). Hasil yang sudah dihapus tidak memutus chat.
- Tampilan: hanya satu chip kecil "Konteks: <judul>" dengan tombol "Lepas" di layar chat. Tidak ada kartu di tempat lain.
- Konteks berlaku untuk percakapan itu saja. Konteks hilang saat dilepas, saat konsultasi baru, atau saat membuka riwayat lain. Di web, kirim otomatis menunggu konteks siap agar pesan pertama sudah membawanya.
- Tes yang mengunci: `backend/tests/unit/test_result_chat_context.py`, `web/tests/unit/chat/chat-result-context.test.ts`, skenario "konteks hasil dari halaman hasil" di golden `chat-screen.json`, dan tes kedua di `mobile/test/chat_context_soap_only_test.dart`.

## Yang masih butuh keputusan Anda
- Izin menghapus catatan uji di akun `pasien1`. Saya tidak akan menghapus tanpa persetujuan.
- Izin commit landing dan dokumen ini. Saya belum commit tanpa perintah Anda.
