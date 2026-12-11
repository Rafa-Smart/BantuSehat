# BantuSehat (HEALTY) — Clean Architecture & Ponytail Guide

BantuSehat enforces **Clean Architecture** (strict inward Dependency Rule) and **Ponytail Architecture** (thin controllers, fat use cases/services, zero-fluff dependencies, and automated boundary tests) across all three platforms: **Backend**, **Web**, and **Mobile**.

---

## 1. Dependency Rule (All Platforms)

```
Presentation  ──▶  Application (Use Cases / Ports)  ──▶  Domain (Entities / Pure Rules)
     │                                                          ▲
     └──────────────(wired via Composition Root)────────────────┘
                                                                │
Infrastructure / Data  ─────────────────────────────────────────┘
```

- **Domain** has **zero** imports from frameworks (`fastapi`, `react`, `next`, `flutter`), HTTP clients, or database/infrastructure layers.
- **Application** depends only on **Domain** and **Application Ports** (`Protocol` / interfaces) — never on `infrastructure` or `presentation`.
- **Presentation** stays thin: validates input, extracts auth context, delegates to a Use Case / Service, and maps output.
- **Composition Root** wires concrete Infrastructure implementations into Application ports.

---

## 2. Platform Breakdown

### Backend (`backend/app/`)
| Layer | Path | Responsibility |
|---|---|---|
| **Domain** | `app/domain/` | Entities, clinical taxonomies, pure domain math/services, repository contracts |
| **Application** | `app/application/` | Use cases (`use_cases/`, `usecases/screening/`), DTOs (`dtos/`), and Ports (`ports/`) |
| **Infrastructure** | `app/infrastructure/` | Supabase repositories, Gemini/Groq AI clients, OCR, WebPush, Telegram, OSM/Nominatim |
| **Composition Root** | `app/composition/` (`core`, `clinical`, `scanners`, `soap`, `radar`, `community`, `notifications`, `screening`, `health`, `media`, `telegram_startup`) | Wiring per area: adapter infrastructure dirakit menjadi use case; `container.py` lama sudah dihapus |
| **Presentation** | `app/presentation/` | Thin FastAPI routers (`api/v1/routers/`, including modular `community/` sub-routers), Pydantic schemas, security & rate-limit dependencies |

**Automated Gate:** `backend/tests/test_ponytail_architecture.py` (nol pelanggaran, tanpa allowlist/pengecualian)
- `domain` dan `application` tidak boleh mengimpor: `httpx`, `requests`, `PIL`, `supabase`, `subprocess`, `shutil`, `pydantic_settings`, `app.core.config`, `app.core.encryption`, `app.infrastructure`, `app.presentation` (domain juga bebas `fastapi`/`starlette`). `app.core.errors` dan `app.core.supabase_credentials` (fungsi murni) tetap boleh.
- `presentation` tidak boleh mengimpor `httpx`, `PIL`, `supabase`, atau `app.infrastructure`.
- Kedua aturan di atas juga diperiksa secara transitif (rantai impor `app.*`, termasuk `__init__.py`). Untuk `presentation`, rantai berhenti di `app.composition` dan `app.presentation.dependencies`: composition root adalah seam resmi yang memang merakit infrastructure.
- `app/main.py` tidak boleh mengimpor `app.infrastructure`.
- Setiap fungsi `<= 60` baris dan setiap file `.py` `<= 400` baris di `app/`.
- Setiap handler router `<= 40` baris.

**Port & adapter baru:**
| Port (`app/application/ports/`) | Adapter (`app/infrastructure/`) |
|---|---|
| `community_store.py`: `CommunityStore`, `StoreRequestError` (galat netral agar application tidak bergantung pada `httpx`/`supabase`) | `database/supabase_community_store.py`: `SupabaseCommunityStore` |
| `medical_term_lookup.py`: `MedicalTermLookup` | `external/nlm_clinical_tables_client.py`: `NlmClinicalTablesClient` (NLM Clinical Tables) |
| `image_inspector.py`: `ImageInspector`, `InvalidImageError` | `media/pillow_image_inspector.py`: `PillowImageInspector` |
| Kesiapan sistem: callable probe yang diinjeksikan ke use case `CheckSystemReadinessUseCase` (`ocr_probe`, `gemini_probe`) | `health/runtime_probes.py` (`is_ocr_runtime_ready`, `is_gemini_runtime_ready`), dirakit di `app/composition/health.py` |

### Web (`web/src/`)
| Layer | Path | Responsibility |
|---|---|---|
| **Domain** | `src/domain/` | Pure TypeScript entities, screening engines, validation rules |
| **Data** | `src/data/` | API gateways, Supabase/BFF clients, local storage adapters |
| **Presentation** | `src/presentation/` | Client UI components and screen hooks |
| **App (Next.js RSC/BFF)** | `src/app/` | Server Components by default + thin BFF API routes (`src/app/api/`) |

**Automated Gate:** `web/scripts/check-architecture.mjs`
- Enforces `domain` cannot import `react`, `next`, `@/data`, `@/presentation`, or `@/app`.
- Enforces `domain` and `presentation` cannot call `fetch()` or access `localStorage`/`sessionStorage` directly.
- Enforces Ponytail package allowlist (`RUNTIME_ALLOWLIST`).

### Mobile (`mobile/lib/`)
| Layer | Path | Responsibility |
|---|---|---|
| **Domain** | `lib/domain/` | Pure Dart entities, repository interfaces (`i_*.dart`), and fat use cases |
| **Data** | `lib/data/` | Remote/local datasources, mappers, repository implementations |
| **Presentation** | `lib/presentation/` | Flutter screens, reusable widgets, and state controllers |
| **Core / DI** | `lib/core/` | `di/service_locator.dart`, theme, network client, shared widgets |

---

## 3. Verification Commands

Run all three platform gates before submitting or merging:

```bash
# Backend (4068 tests including Ponytail Architecture gate)
PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/ -q

# Web (architecture gate + unit tests)
cd web && node scripts/check-architecture.mjs && npm test

# Mobile (static analyzer + 199+ widget/unit tests)
cd mobile && flutter analyze && flutter test
```
