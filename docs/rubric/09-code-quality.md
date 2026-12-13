# 09 — Kerapihan Code & Clean Architecture (Bobot 10%)

Dokumen ini merangkum standar arsitektur, modularisasi lintas platform, hasil pembersihan *god files*, serta penegakan aturan arsitektur secara otomatis di CI.

---

## 1. Penegakan Dependency Rule Otomatis

Aturan lapisan Clean Architecture (*Presentation → Application → Domain ← Infrastructure*) didokumentasikan di [`ARCHITECTURE.md`](../../ARCHITECTURE.md) dan ditegakkan oleh tes otomatis:
- **Backend:** [`test_ponytail_architecture.py`](../../backend/tests/test_ponytail_architecture.py) memastikan:
  - `presentation` tidak mengimpor `httpx`, `PIL`, `supabase`, atau `app.infrastructure`;
  - `application` dan `domain` tidak mengimpor `httpx`, `requests`, `PIL`, `supabase`, `subprocess`, `shutil`, `pydantic_settings`, `app.core.config`, `app.core.encryption`, `app.infrastructure`, atau `app.presentation` (domain juga bebas `fastapi`/`starlette`);
  - `app/main.py` tidak mengimpor `app.infrastructure`;
  - Setiap fungsi maksimal 60 baris dan setiap file `.py` maksimal 400 baris, nol pengecualian (tanpa allowlist);
  - Setiap handler router maksimal 40 baris.
- **Web:** [`web/scripts/check-architecture.mjs`](../../web/scripts/check-architecture.mjs) memverifikasi batas lapisan pada 308 file TypeScript/TSX, ditambah `npx tsc --noEmit` dan `npm run tokens:check`.
- **Mobile:** `flutter analyze` (0 isu) & [`mobile/analysis_options.yaml`](../../mobile/analysis_options.yaml).

---

## 2. Hasil Modularisasi & Pemecahan God Files

- **Composition Root Terpisah:** `container.py` dipecah menjadi modul per area di [`backend/app/composition/`](../../backend/app/composition) (`core`, `clinical`, `scanners`, `soap`, `radar`, `community`, `notifications`, `screening`, `health`, `media`, `telegram_startup`), dengan 14 modul port di [`backend/app/application/ports/`](../../backend/app/application/ports).
- **Port & Adapter Baru:** `StoreRequestError` + `CommunityStore` ([`community_store.py`](../../backend/app/application/ports/community_store.py)) diimplementasikan `SupabaseCommunityStore` ([`supabase_community_store.py`](../../backend/app/infrastructure/database/supabase_community_store.py)); `MedicalTermLookup` ([`medical_term_lookup.py`](../../backend/app/application/ports/medical_term_lookup.py)) oleh klien NLM Clinical Tables ([`nlm_clinical_tables_client.py`](../../backend/app/infrastructure/external/nlm_clinical_tables_client.py)); `ImageInspector`/`InvalidImageError` ([`image_inspector.py`](../../backend/app/application/ports/image_inspector.py)) oleh `PillowImageInspector` ([`pillow_image_inspector.py`](../../backend/app/infrastructure/media/pillow_image_inspector.py)); probe kesiapan runtime di [`runtime_probes.py`](../../backend/app/infrastructure/health/runtime_probes.py) dirakit di [`composition/health.py`](../../backend/app/composition/health.py).
- **Pemecahan Router & Service Komunitas:** `community_router.py` dipecah menjadi sub-router tematik di [`backend/app/presentation/api/v1/routers/community/`](../../backend/app/presentation/api/v1/routers/community), dan `community_service.py` dipecah menjadi mixin di [`backend/app/application/services/community/`](../../backend/app/application/services/community).
- **Web & Mobile:** `icons.tsx` dipecah per domain ([`web/src/presentation/components/icons/`](../../web/src/presentation/components/icons)); `healty_app_state.dart` dipecah ke 7 *extension part* di [`mobile/lib/presentation/state/parts/`](../../mobile/lib/presentation/state/parts) dan `main.dart` diringkas menjadi 24 baris.

---

## 3. Linting & Konsistensi

- **Backend:** Konfigurasi `ruff` tersedia di [`backend/pyproject.toml`](../../backend/pyproject.toml).
- **Web:** `eslint` + `tokens:check` + `check-architecture.mjs`.
- **Mobile:** `flutter analyze` berdasarkan `analysis_options.yaml`.
