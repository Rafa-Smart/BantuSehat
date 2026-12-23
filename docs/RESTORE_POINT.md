# Titik kembali: sebelum perubahan performa (2026-12-23)

Kondisi produksi yang terbukti sehat sebelum perubahan performa (Tahap 0–4) dan sebelum rencana
pindah backend ke Vercel. Semua langkah di bawah mengembalikan ke kondisi ini persis.

| Komponen | Kondisi titik kembali | Cara memastikan |
|---|---|---|
| Kode (GitHub) | tag `restore-point/2026-12-23-sebelum-performa` → commit `2562ebe` (main) | `git ls-remote --tags origin 'restore-point*'` |
| Backend (HF Space `rafa-smart-ai/healty-backend`) | revisi Space `cfae8c3` (kode dari main `2562ebe`) | `curl -s https://huggingface.co/api/spaces/rafa-smart-ai/healty-backend` → `sha` |
| Web (Vercel `bantusehat.vercel.app`) | deployment produksi dari main `2562ebe`, region fungsi default (iad1) | Dashboard Vercel → Deployments |
| Database (Supabase `ygmrbyoebraipdptwloi`) | 65 migrasi; **belum** ada `migration_rls_initplan_and_fk_indexes.sql` | `./bantusehat status --prod` |
| URL backend yang dipakai | `HEALTY_BACKEND_URL` = URL HF Space (web Vercel + secret GitHub Actions); Flutter = URL HF | env Vercel / secret GitHub / `mobile` config |

## Cara kembali (per komponen; lakukan hanya yang berubah)

1. **Web** — paling cepat: Dashboard Vercel → Deployments → deployment dari `2562ebe` → *Promote to
   Production* (instan, tanpa build). Bila region atau `HEALTY_BACKEND_URL` sempat diubah, kembalikan
   region ke default dan URL ke HF Space, lalu promote ulang.
2. **Backend HF** — deploy ulang kode titik kembali:
   ```bash
   git switch --detach restore-point/2026-12-23-sebelum-performa
   ./bantusehat deploy backend
   git switch main
   ```
3. **Database** — hanya bila migrasi RLS/FK sudah diterapkan dan perlu dibatalkan: jalankan
   `scripts/rollback/migration_rls_initplan_and_fk_indexes.down.sql` di SQL Editor Supabase (sudah
   diuji: kebijakan dan index kembali identik), lalu hapus baris migrasi itu dari ledger.
   Perubahan ini hanya performa; data tidak tersentuh.
4. **Backend Vercel (bila nanti dibuat)** — cukup kembalikan `HEALTY_BACKEND_URL` (web + GitHub
   Actions) ke URL HF Space. HF Space tetap hidup selama masa transisi, jadi tidak ada data yang hilang:
   keduanya memakai Supabase yang sama.
5. **Flutter** — APK yang sudah terpasang tetap memakai URL lamanya; APK titik kembali dapat dibangun
   ulang dari tag di atas.
