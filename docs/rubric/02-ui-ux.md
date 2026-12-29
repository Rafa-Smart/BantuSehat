# 02 — User Interface & Pengalaman Pengguna (Bobot 15%)

Dokumen ini merangkum alur pengguna (*user flow*) lintas platform (Next.js Web dan Flutter Mobile), sistem desain, aksesibilitas, responsivitas, serta rencana/lokasi aset visual.

---

## 1. Alur Pengguna Utama (User Flow)

```mermaid
flowchart LR
    AUTH["Login / Consent UU PDP"] --> HOME["Beranda & Journey Pasien"]
    HOME --> CHAT["Chat Klinis + Active Interviewer"]
    HOME --> SCREEN["Wawancara Skrining (35 Modul)"]
    HOME --> EARLY["Hub Deteksi Dini (12 Web / 9 Mobile)"]
    HOME --> SCAN["AI Scanner (Derma/Wound/Lab)"]
    HOME --> RADAR["Radar Faskes & Apotek"]
    HOME --> COMM["Komunitas, DM & Video Konsultasi Daily"]
    HOME --> REM["Pengingat Obat/Luka (Telegram / Web Push)"]
    HOME --> SOS["SOS Darurat 119 & Profil ICE"]
```

---

## 2. Sistem Desain & Komponen UI

- **Web (Next.js App Router + Tailwind):**
  - Token desain diperiksa otomatis oleh `npm run tokens:check` di [`web/package.json`](../../web/package.json).
  - Ikon terstruktur per domain di [`web/src/presentation/components/icons/`](../../web/src/presentation/components/icons) (`navigation.tsx`, `media.tsx`, `clinical.tsx`).
  - Hub Deteksi Dini menyajikan **13 modul** pada `/app/deteksi-dini` ([`early-detection-hub.tsx`](../../web/src/presentation/early-detection/early-detection-hub.tsx)).
- **Mobile (Flutter):**
  - Hub Deteksi Dini menyajikan **16 alat dalam 5 domain** (interaktif dan pencatat) pada [`early_detection_hub_screen.dart`](../../mobile/lib/presentation/screens/early_detection_hub_screen.dart).
  - State aplikasi terorganisir ke 7 *extension part* tematik di [`mobile/lib/presentation/state/parts/`](../../mobile/lib/presentation/state/parts).

---

## 3. Aksesibilitas & Responsivitas

- **Semantics & Kontras (Mobile):** Diuji pada suite Flutter di `mobile/test/` (memastikan label semantik dan tata letak sempit tidak overflow).
- **Layout Responsif (Web):** Menggunakan grid adaptif Tailwind untuk viewport mobile hingga desktop di [`web/src/presentation/`](../../web/src/presentation).
- **Verifikasi otomatis:**
  - `cd mobile && flutter test` (199 tes lulus).
  - `cd web && npm run tokens:check`.

---

## 4. Status Screenshot Aktual

> **Catatan Jujur:** Screenshot antarmuka langsung belum disertakan di repositori ini karena pengambilan gambar akurat memerlukan instance backend + Supabase + emulator/browser aktif. Saat aplikasi dijalankan, screenshot disimpan ke `docs/assets/screenshots/` sesuai standar pada [`docs/REVIEWER_GUIDE.md`](../REVIEWER_GUIDE.md).
