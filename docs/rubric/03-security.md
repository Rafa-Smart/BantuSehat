# 03 — Keamanan Aplikasi (Bobot 10%)

Dokumen ini memetakan model ancaman, kontrol pertahanan berlapis (autentikasi JWT, otorisasi kepemilikan, *Row Level Security*, pembatasan laju, dan validasi berkas), serta bukti pengujian akses ilegal.

---

## 1. Matriks Ancaman → Pertahanan → Pengujian

| Ancaman | Mekanisme Pertahanan | Lokasi Kode | Tes yang Membuktikan |
|---|---|---|---|
| **Akses tanpa login (Unauthenticated)** | Dependency `get_current_user_id` wajib Bearer JWT valid | [`patient_security.py`](../../backend/app/presentation/patient_security.py) | [`test_patient_security.py`](../../backend/tests/test_patient_security.py), [`test_unauthorized_access_matrix.py`](../../backend/tests/test_unauthorized_access_matrix.py) |
| **Token palsu / kedaluwarsa / auth down** | `InvalidAccessToken` → HTTP 401; `AuthUnavailable` → HTTP 503 (*fail-closed*) | [`auth_errors.py`](../../backend/app/core/auth_errors.py), [`supabase_token_verifier.py`](../../backend/app/infrastructure/auth/supabase_token_verifier.py) | [`test_unauthorized_access_matrix.py`](../../backend/tests/test_unauthorized_access_matrix.py) |
| **IDOR / Lintas Pasien** | `AuthorizePatientAccessUseCase.ensure_owns_consultation` (backend); RLS untuk akses langsung ke database | [`authorize_patient_access.py`](../../backend/app/application/use_cases/authorize_patient_access.py) | [`test_patient_security.py`](../../backend/tests/test_patient_security.py), [`test_unauthorized_access_matrix.py`](../../backend/tests/test_unauthorized_access_matrix.py) |
| **Pemrosesan tanpa consent UU PDP** | Gate `require_patient_consent` pada endpoint klinis | [`patient_security.py`](../../backend/app/presentation/patient_security.py) | [`test_patient_security.py`](../../backend/tests/test_patient_security.py) |
| **Akses fitur admin oleh non-admin** | Verifikasi peran dokter/admin di service komunitas | [`doctor_admin_router.py`](../../backend/app/presentation/api/v1/routers/community/doctor_admin_router.py) | [`test_unauthorized_access_matrix.py`](../../backend/tests/test_unauthorized_access_matrix.py) |
| **Brute-force / spam API** | Rate limiter persisten berbasis PostgreSQL (HTTP 429 + `Retry-After`) | [`migration_patient_api_rate_limits.sql`](../../scripts/migration_patient_api_rate_limits.sql) | [`test_patient_security.py`](../../backend/tests/test_patient_security.py) |
| **Upload gambar berbahaya** | Validasi magic-bytes `PIL.Image.verify()`, whitelist format (JPEG/PNG/WEBP), batas 5 MB & 20 MP, re-encode | [`shared.py`](../../backend/app/presentation/api/v1/routers/community/shared.py) | Diuji pada suite router komunitas & scanner |

---

## 2. Pertahanan Database: 62 Policy RLS

Berdasarkan audit skrip SQL di `scripts/*.sql`, terdapat **62 `CREATE POLICY`** (termasuk pendefinisian ulang dan 2 yang dibuat lewat SQL dinamis) yang tersebar di **15 file SQL** (termasuk [`migration_patient_rls_hardening.sql`](../../scripts/migration_patient_rls_hardening.sql)), membatasi akses baris data medis pasien (`auth.uid() = user_id`) dan peran komunitas/dokter di tingkat PostgreSQL.

**Cakupan:** RLS berlaku pada akses langsung ke database dengan peran `anon`/`authenticated`. Backend FastAPI memakai *service-role key* yang melewati RLS, sehingga kepemilikan data pada permintaan lewat backend ditegakkan oleh kode aplikasi (baris IDOR di atas).

Referensi model ancaman lengkap juga tersedia di [`docs/security/threat-model.md`](../security/threat-model.md).

---

## 3. Verifikasi Otomatis

```bash
PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/test_patient_security.py backend/tests/test_unauthorized_access_matrix.py -v
```

---

## 4. Pemantauan Keamanan Berkelanjutan (bukan hanya klaim statis)

Selain pengujian otomatis di atas, proyek ini diperiksa langsung ke *database linter* Supabase (`get_advisors`, kategori `security`) terhadap project produksi. Hasil terakhir (25 Desember 2026):

| Temuan | Tingkat | Analisis | Tindak Lanjut |
|---|---|---|---|
| 28 tabel sensitif (komunitas, DM, consent, janji temu dokter, kunci AI) ber-RLS aktif **tanpa policy eksplisit** | INFO | **Aman secara default**: tanpa policy, Postgres menolak seluruh akses `anon`/`authenticated` langsung ke tabel ini — kepemilikan data pada tabel tersebut ditegakkan sepenuhnya oleh backend (service-role key + `AuthorizePatientAccessUseCase`), bukan celah | Tidak perlu tindakan; sudah sesuai desain *backend-mediated access* |
| *Leaked Password Protection* (cek sandi bocor via HaveIBeenPwned) belum diaktifkan | WARN | Fitur gratis bawaan Supabase Auth, tidak mengurangi keamanan yang ada, tapi menambah lapisan pencegahan kredential stuffing | Diaktifkan manual lewat Dashboard Supabase (Authentication → Policies) — di luar jangkauan API/MCP otomatis |
| Ekstensi `vector`, `pg_trgm`, `btree_gist` terpasang di schema `public`, bukan schema terpisah | WARN | Kerapihan skema, bukan vektor eksploitasi yang diketahui untuk ekstensi ini | Dicatat sebagai item teknis, bukan prioritas keamanan |
| Web mengirim `Content-Security-Policy` dalam mode **Report-Only** ([`next.config.ts`](../../web/next.config.ts)), belum diberlakukan (*enforced*) | INFO | Keputusan desain yang disengaja dan dikomentari di kode: menyalakan versi *enforced* sebelum semua halaman bersih dari pelanggaran bisa memblokir skrip/gaya yang sah dan merusak fitur — strategi *staged rollout* yang wajar, bukan kelalaian | Belum diaktifkan penuh; perlu memeriksa konsol pelanggaran CSP di seluruh halaman dulu sebelum mengganti header ke mode *enforced* |

Tidak ditemukan tabel data medis pasien yang bisa diakses lintas pengguna, kunci rahasia (`SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, dll.) tidak pernah ter-*commit* ke Git (diverifikasi ke seluruh histori `git log --all -p -- '*.env*'`), dan CORS dibatasi *whitelist* domain (bukan `*`) di [`app/main.py`](../../backend/app/main.py).

> Perintah untuk mengulang pemeriksaan ini: Supabase MCP `get_advisors(type="security")`, atau Dashboard → Advisors → Security.
