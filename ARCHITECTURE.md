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
| **Composition Root** | `app/composition/container.py` | Central DI container wiring infrastructure adapters into use cases |
| **Presentation** | `app/presentation/` | Thin FastAPI routers (`api/v1/routers/`, including modular `community/` sub-routers), Pydantic schemas, security & rate-limit dependencies |

**Automated Gate:** `backend/tests/test_ponytail_architecture.py`
- Enforces `domain` has zero framework/infra/presentation imports.
- Enforces `application` has zero `app.infrastructure` or `app.presentation` imports.
- Enforces `presentation` has zero `app.infrastructure` imports.
- Enforces every router endpoint handler stays thin (`<= 40` lines).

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
# Backend (436+ tests including Ponytail Architecture gate)
PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/ -q

# Web (architecture gate + unit tests)
cd web && node scripts/check-architecture.mjs && npm test

# Mobile (static analyzer + 199+ widget/unit tests)
cd mobile && flutter analyze && flutter test
```
