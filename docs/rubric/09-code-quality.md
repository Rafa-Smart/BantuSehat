# 09 — Kerapihan Code & Clean Architecture (Bobot 10%)

Dokumen ini merangkum standar arsitektur, modularisasi lintas platform, hasil pembersihan *god files*, serta penegakan aturan arsitektur secara otomatis di CI.

---

## 1. Penegakan Dependency Rule Otomatis

Aturan lapisan Clean Architecture (*Presentation → Application → Domain ← Infrastructure*) didokumentasikan di [`ARCHITECTURE.md`](../../ARCHITECTURE.md) dan ditegakkan oleh tes otomatis:
- **Backend:** [`test_ponytail_architecture.py`](../../backend/tests/test_ponytail_architecture.py) memastikan:
  - `presentation` tidak mengimpor `app.infrastructure`;
  - `application` tidak mengimpor `app.infrastructure` maupun `app.presentation`;
  - `domain` bebas dari framework/infrastructure/presentation;
  - Setiap handler router maksimal 40 baris.
- **Web:** [`web/scripts/check-architecture.mjs`](../../web/scripts/check-architecture.mjs) memverifikasi batas lapisan pada 308 file TypeScript/TSX, ditambah `npx tsc --noEmit` dan `npm run tokens:check`.
- **Mobile:** `flutter analyze` (0 isu) & [`mobile/analysis_options.yaml`](../../mobile/analysis_options.yaml).

---

## 2. Hasil Modularisasi & Pemecahan God Files

- **Composition Root Terpisah:** Wiring dependensi dipusatkan di [`backend/app/composition/container.py`](../../backend/app/composition/container.py) dan 8 *Protocol* port di [`backend/app/application/ports/`](../../backend/app/application/ports).
- **Pemecahan Router & Service Komunitas:** `community_router.py` dipecah menjadi sub-router tematik di [`backend/app/presentation/api/v1/routers/community/`](../../backend/app/presentation/api/v1/routers/community), dan `community_service.py` dipecah menjadi mixin di [`backend/app/application/services/community/`](../../backend/app/application/services/community).
- **Web & Mobile:** `icons.tsx` dipecah per domain ([`web/src/presentation/components/icons/`](../../web/src/presentation/components/icons)); `healty_app_state.dart` dipecah ke 7 *extension part* di [`mobile/lib/presentation/state/parts/`](../../mobile/lib/presentation/state/parts) dan `main.dart` diringkas menjadi 24 baris.

---

## 3. Linting & Konsistensi

- **Backend:** Konfigurasi `ruff` tersedia di [`backend/pyproject.toml`](../../backend/pyproject.toml).
- **Web:** `eslint` + `tokens:check` + `check-architecture.mjs`.
- **Mobile:** `flutter analyze` berdasarkan `analysis_options.yaml`.
