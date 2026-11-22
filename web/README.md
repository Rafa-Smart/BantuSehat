# HEALTY Web

Situs web HEALTY (landing page + aplikasi web) berbasis Next.js. Backend memakai Hugging Face; autentikasi memakai Supabase (email + kata sandi).

## Menjalankan
```bash
cd web
cp .env.example .env.local   # opsional; default sudah menunjuk ke HF & Supabase
npm install
npm run dev                  # http://localhost:3000
```

## Perintah
| Perintah | Fungsi |
| :--- | :--- |
| `npm run verify` | Token sinkron + arsitektur + lint + typecheck + tes (wajib hijau sebelum commit) |
| `npm run tokens:sync` | Bangkitkan `src/core/theme/tokens.css` dari `mobile/lib/core/theme/app_colors.dart` |
| `npm run arch:check` | Periksa aturan Clean Architecture + Ponytail |
| `bash scripts/smoke-bff.sh` | Smoke test proxy & login terhadap server dev |

## Arsitektur (cermin mobile & backend)
`domain` (TS murni) ← `data` ← `app/api` (route tipis). `presentation` memakai `domain`. Browser hanya memanggil origin sendiri (`/api/healty/*`, `/api/auth/*`); server Next menyisipkan token dari cookie `httpOnly` lalu meneruskan ke HF. Aturan Ponytail: tanpa library yang bisa diganti TS native; dependensi runtime hanya `next`, `react`, `react-dom`, `leaflet`.

## Keamanan
Cookie sesi `httpOnly; SameSite=Lax` (+`Secure` di production), perlindungan CSRF (header kustom + Origin), allow-list path proxy, batas body 11 MB, isi data medis tidak dicatat.

Rencana lengkap: `docs/superpowers/specs/2026-11-22-nextjs-web-master-plan.md`.
