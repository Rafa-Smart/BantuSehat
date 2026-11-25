# Desain Arsitektur: Perjalanan Klinis Terpadu (Active Journey Banner & Contextual Return)

**Tanggal:** 2026-11-25  
**Status:** Siap Review  
**Cakupan:** Fase 1 (Backend `record_id` pada evaluasi skrining + Frontend Active Journey Banner, `?record=` reopen, contextual handoffs ke Scan/Chat/SOAP/Radar, draf wawancara) & Fase 2 (Integrasi ringkasan perjalanan ke Chat & SOAP).

---

## 1. Latar Belakang & Masalah Pengguna
Saat ini fitur-fitur klinis di HEALTY (`Skrining`, `Scan Lab/Derma/Wound`, `Chat`, `SOAP`, `Radar`) bekerja terpisah:
1. Saat wawancara skrining (mis. Diabetes) selesai, hasil hanya disimpan di React `useState`. Tombol **Buka LabScan / DermaScan / WoundScan** di [`ScreeningScreen`](../../../web/src/presentation/screening/screening-screen.tsx) mengarah ke `/app/scan` polos tanpa parameter `tab`, `module`, atau `record`.
2. Ketika pasien masuk ke `/app/scan`, tidak ada konteks bahwa mereka datang dari hasil Skrining Diabetes, dan tidak ada tombol kembali ke hasil evaluasi sebelumnya.
3. Jika pasien menekan tombol *Back* browser ke `/app/skrining`, hasil skrining ter-reset menjadi halaman Katalog karena URL tidak memuat `recordId` dan draf/hasil tidak dipulihkan secara otomatis.

## 2. Prinsip UX yang Diterapkan
- **User Control & Freedom:** Pasien selalu memiliki jalur kembali 1-ketuk (`← Kembali ke Hasil Skrining`) tanpa kehilangan hasil bacaan.
- **Visibility of System Status:** Pasien melihat posisi langkahnya saat ini (mis. `Skrining Diabetes (Risiko Tinggi) → LabScan`).
- **Recognition Over Recall:** Ringkasan hasil skrining & temuan lab ikut terbawa di banner konteks agar pasien tidak perlu mengingat atau mengetik ulang gejalanya.
- **Hick's Law & Progressive Disclosure:** Banner default tampil ringkas 1 baris (`flex`, target sentuh `>= 44px`), detail langkah & tombol sekunder muncul bila diperluas.
- **Safety First:** Pada rute `/sos` dan `/consent` atau saat kondisi darurat (`emergency`), instruksi 119/IGD tetap menjadi prioritas utama dan banner perjalanan disembunyikan agar tidak mengganggu fokus darurat.

---

## 3. Arsitektur & Model Data (`ClinicalJourney`)

### 3.1 Struktur Data Frontend (`web/src/domain/entities/clinical-journey.ts`)
Perjalanan menyimpan referensi ringan (bukan duplikat data medis sensitif penuh), ber-TTL **48 jam**, di-scope per akun (`healty_journey_v1:<userKey>`), dan dibersihkan saat logout:

```ts
export type JourneyStepStatus = 'pending' | 'in_progress' | 'completed';

export interface ScreeningJourneyRef {
  readonly recordId?: string;
  readonly moduleId: string;
  readonly moduleTitle: string;
  readonly riskLevel: 'low' | 'medium' | 'high' | 'emergency';
  readonly score: number;
  readonly summaryHighlight: string; // ringkasan 1 kalimat non-PII
  readonly recommendedScanTab?: 'lab' | 'derma' | 'wound';
  readonly completedAt: string;
}

export interface ScanJourneyRef {
  readonly tab: 'lab' | 'derma' | 'wound';
  readonly recordIds: readonly string[];
  readonly highlight: string; // mis. "3 nilai di luar rentang" atau "Scan selesai"
  readonly completedAt: string;
}

export interface ClinicalJourney {
  readonly id: string;
  readonly status: 'active' | 'completed' | 'dismissed';
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly expiresAt: string; // updatedAt + 48 jam
  readonly screening?: ScreeningJourneyRef;
  readonly scans: readonly ScanJourneyRef[];
  readonly chatConsultationId?: string;
}
```

### 3.2 Penyimpanan & Keamanan
1. **Per-User Local Persistence (`web/src/data/journey/journey-storage.ts`):**
   - Disimpan di `localStorage` dengan kunci terisolasi per user (`getCurrentUserScope()`), disinkronkan antar tab via `window.addEventListener('storage', ...)`, dan dihapus saat `logout()`.
   - Membungkus akses `localStorage` dalam `try/catch` agar aman saat browser memblokir storage (graceful degradation).
   - **Draf Wawancara Skrining:** Disimpan sementara di `sessionStorage` per `moduleId` (`healty_screening_draft:<moduleId>`) sehingga menekan *Back* di tengah pertanyaan atau me-refresh tidak membuang jawaban yang sudah diisi; draf dihapus begitu evaluasi selesai atau user menekan *Ulangi Skrining*.
2. **Validasi Rute Internal (Anti Open-Redirect):**
   - Setiap parameter `returnTo` hanya diterima jika diawali `/app/` dan tidak mengandung `//` atau protokol eksternal.

---

## 4. Perubahan Backend (Minimal & Backward-Compatible)

1. **`EvaluateScreeningResponse` menyertakan `record_id`:**
   - Di [`screening_schemas.py`](../../../backend/app/presentation/api/v1/schemas/screening_schemas.py), tambahkan `record_id: Optional[str] = None`.
   - Di [`screening_router.py`](../../../backend/app/presentation/api/v1/routers/screening_router.py), saat `save_use_case.execute(...)` berhasil, isi `result["record_id"] = saved_record.id`.
   - Untuk user tamu (unauthenticated) atau jika DB gagal, `record_id` bernilai `None` dan frontend tetap menyimpan fallback snapshot hasil skrining di perjalanan sesi aktif (`screeningResultSnapshot` non-PII sementara bila `recordId` tidak tersedia).
2. **Endpoint Detail Riwayat Sudah Siap:**
   - `GET /api/v1/screening/history/{record_id}` di [`screening_router.py`](../../../backend/app/presentation/api/v1/routers/screening_router.py) serta `ScreeningRepositoryImpl.getRecordDetail(recordId)` di web sudah tersedia untuk memuat ulang hasil lengkap ketika `/app/skrining?record=<id>` dibuka.

---

## 5. Alur Pengguna End-to-End (Fase 1 & Fase 2)

### 5.1 Fase 1 — Fondasi Skrining ↔ Scan ↔ Riwayat
1. **Wawancara Skrining (`/app/skrining?module=diabetes`):**
   - Setiap jawaban disimpan ke draf `sessionStorage`.
   - Jika ada perjalanan aktif dari modul berbeda, tampilkan konfirmasi non-blocking: *"Lanjutkan perjalanan sebelumnya atau mulai perjalanan baru untuk modul ini?"*.
   - Saat selesai, `evaluate_screening` mengembalikan `record_id` (dan data hasil). URL diperbarui secara halus via `router.replace('/app/skrining?record=' + recordId)` bila `recordId` tersedia sehingga menekan *Back* dari halaman lain **langsung membuka hasil evaluasi tadi, bukan katalog kosong**.
   - Otomatis memulai/memperbarui `ClinicalJourney` dengan `screening` ref dan `recommendedScanTab`.
2. **Handoff Berkonteks ke Scan:**
   - Tombol DermaScan mengarah ke `/app/scan?tab=derma&from=screening&record=<id>&journey=<journeyId>` (LabScan `tab=lab`, WoundScan `tab=wound`).
   - [`ScannerHubScreen`](../../../web/src/presentation/scanner/scanner-hub-screen.tsx) langsung membuka tab yang sesuai dan membaca konteks `ClinicalJourney`.
   - Begitu analisis LabScan/DermaScan/WoundScan selesai, hasilnya dicatat ke `journey.scans` (berisi `tab`, `recordIds`, dan ringkasan non-PII), lalu muncul kartu **Langkah Berikutnya**:
     - Tombol utama: **`← Kembali ke Hasil Skrining`** (menuju `/app/skrining?record=<id>` atau membuka hasil tersimpan).
     - Tombol sekunder: **`Diskusikan di Chat AI`** (`/app/chat?journey=<journeyId>`) atau **`Buat Ringkasan Dokter (SOAP)`** (`/app/catatan?journey=<journeyId>`).
3. **Active Journey Banner di [`AppShell`](../../../web/src/presentation/shell/app-shell.tsx):**
   - Tampil konsisten di `/app`, `/app/skrining`, `/app/scan`, `/app/pindai`, `/app/chat`, `/app/radar`, `/app/catatan` ketika ada `ClinicalJourney` aktif (tersembunyi di `/sos`, `/consent`, dan saat mode darurat aktif).
   - Menampilkan:
     - Jejak status ringkas (mis. `Skrining Diabetes (Risiko Tinggi) → LabScan`).
     - 1 tombol kembali kontekstual (`← Kembali ke Hasil Skrining` saat di Scan/Chat, atau `Lanjut ke LabScan` saat di hasil Skrining).
     - Tombol expand untuk melihat ringkasan catatan yang sudah terkumpul dalam perjalanan ini.
     - Tombol **Tutup Perjalanan** dengan konfirmasi singkat agar user tidak menutup tanpa sengaja.
   - Menggunakan `aria-live="polite"`, navigasi keyboard penuh, dan tinggi target klik minimal `44px`.
4. **Penanganan Rekaman Tidak Ditemukan:**
   - Jika `/app/skrining?record=<id>` gagal memuat karena rekaman sudah dihapus atau bukan milik user, tampilkan kartu ramah **"Rekaman skrining tidak ditemukan atau telah dihapus"** dengan tombol ke **Lihat Riwayat** dan **Katalog Modul** (tidak pernah blank).

### 5.2 Fase 2 — Integrasi Lanjutan ke Chat & Catatan SOAP
1. **Chat AI (`/app/chat`):**
   - Jika ada `ClinicalJourney` aktif, [`ChatScreen`](../../../web/src/presentation/chat/chat-screen.tsx) menyediakan banner *"Lampirkan Konteks Perjalanan (Skrining + Scan)"* yang otomatis mengisi konteks klinis ringkas tanpa mengetik ulang.
   - Tombol aksi dari chatbot (`suggested_actions` ke Skrining/Radar/SOAP) otomatis menyertakan parameter perjalanan aktif.
2. **Catatan / SOAP (`/app/catatan`):**
   - Menarik rangkuman dari `ClinicalJourney` (hasil skrining + ringkasan lab/derma/wound) untuk mengisi draf ringkasan kunjungan dokter.

---

## 6. Rencana Pengujian & Verifikasi
- **Backend (`pytest`):** Memastikan `POST /api/v1/screening/{module_id}/evaluate` mengembalikan `record_id` untuk user terautentikasi dan `None` untuk tamu tanpa error.
- **Frontend (`vitest`):**
  1. Unit test `ClinicalJourney` store (TTL 48 jam, clear on logout, cross-tab sync, safe route validation, fallback saat storage error).
  2. Unit test pemulihan hasil skrining via `?record=<id>` termasuk state rekaman tidak ditemukan.
  3. Unit test handoff `/app/scan?tab=lab&from=screening&record=...` dan pembaruan langkah setelah scan selesai.
  4. Unit test aksesibilitas & visibilitas `ActiveJourneyBanner` (sembunyi di `/sos`/`/consent`, tampil di halaman klinis, konfirmasi tutup).
