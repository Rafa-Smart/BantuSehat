# 🛡️ MediCore AI — Standar Baku Penulisan Kode (Coding Standards)
> **PANDUAN MUTLAK & ATURAN REKAYASA KODE (100% CLEAN ARCHITECTURE & PONYTAIL ARCHITECTURE)**  
> **Status:** Wajib Dipatuhi Tanpa Pengecualian (*No Excuse Policy*) di Seluruh Folder Proyek (`backend/`, `mobile/`, `web/`, `scripts/`).

---

## 1. MENGAPA STANDAR INI MUTLAK? (THE CORE PHILOSOPHY)

Dalam pengembangan **MediCore AI**, kualitas sistem tidak hanya dinilai dari apakah fitur dapat berjalan, melainkan **bagaimana kode tersebut dibangun, diisolasi, dan dirawat**. 

Perpaduan dua disiplin rekayasa wajib diterapkan secara konsisten:
1. **Clean Architecture (Robert C. Martin):** Memisahkan aturan bisnis medis (*Domain & Use Case*) sepenuhnya dari framework, database, dan UI. UI dan database hanyalah detail yang dapat diganti kapan saja tanpa merusak logika klinis.
2. **Ponytail Architecture (Zero-Fluff & Anti-Overengineering):** Menghilangkan *dependency bloat*. Jangan menginstal library pihak ketiga jika bahasa native (Python, Dart, TypeScript) dapat menyelesaikannya secara elegan dalam < 40 baris kode. Controllers wajib tipis (*thin*), Use Cases/Services padat logika (*fat*), dan tipe data memiliki satu sumber kebenaran (*Single Source of Truth*).

---

## 2. ATURAN EMAS DEPENDENSI (THE INWARD DEPENDENCY RULE)

```
        ┌────────────────────────────────────────────────────────┐
        │                 PRESENTATION LAYER                     │
        │  (FastAPI Routers / Flutter UI / React Views & Bento)  │
        └───────────────────────────┬────────────────────────────┘
                                    │ Memanggil (Inward)
                                    ▼
        ┌────────────────────────────────────────────────────────┐
        │                  APPLICATION LAYER                     │
        │         (Use Cases / Interactors / Fat Services)       │
        └───────────────────────────┬────────────────────────────┘
                                    │ Mengatur & Memakai (Inward)
                                    ▼
        ┌────────────────────────────────────────────────────────┐
        │                    DOMAIN LAYER                        │
        │      (Pure Entities, Value Objects, Repository ABC)    │
        │           ★ 100% PURE — ZERO DEPENDENCY ★              │
        └───────────────────────────▲────────────────────────────┘
                                    │ Mengimplementasikan (Interface)
        ┌───────────────────────────┴────────────────────────────┐
        │                 INFRASTRUCTURE / DATA                  │
        │     (Supabase Client, Gemini AI, TFLite, ML Kit OCR)   │
        └────────────────────────────────────────────────────────┘
```

### Hukum Tak Terbantahkan (*Non-Negotiable Laws*):
1. **Domain Layer adalah Suci:**
   - Folder `domain/` **DILARANG KERAS** mengimpor framework apapun (`fastapi`, `flutter/material.dart`, `react`, `supabase`, `dio`, `axios`, `sqlalchemy`).
   - Domain hanya boleh berisi tipe data murni, entitas bisnis, aturan validasi medis mandiri, dan kontrak antarmuka (*abstract class / interface*).
2. **Arah Ketergantungan Selalu ke Dalam (*Inward Only*):**
   - Layer luar boleh mengenal layer dalam.
   - Layer dalam **HARAM** mengenal atau mengimpor file dari layer luar.
   - Contoh: Domain tidak boleh tahu bahwa database-nya adalah Supabase; Application tidak boleh tahu apakah request datang dari HTTP FastAPI atau CLI script.
3. **Komunikasi Melalui Abstraksi (Dependency Inversion):**
   - Use Case tidak pernah memanggil Supabase secara langsung. Use Case hanya memanggil `MedicalKnowledgeRepository` (antarmuka abstrak). Implementasi konkretnya (`SupabaseMedicalKnowledgeRepository`) diinjeksi dari luar (*Dependency Injection*).

---

## 3. PRINSIP PONYTAIL: ZERO-FLUFF & ANTI-OVERENGINEERING

### A. Prinsip 1: Pure Native Language First
**Dilarang menginstal library external (npm/pip/pub) jika solusi native dapat ditulis dalam < 40 baris kode.**

| Kebutuhan | ❌ DILARANG (Bloat) | ✅ WAJIB NATIVE PONYTAIL |
| :--- | :--- | :--- |
| **UUID Generator** | `uuid` npm / pip pihak ketiga ekstra | TS: `crypto.randomUUID()` <br> Py: `import uuid; uuid.uuid4()` <br> Dart: Native generator |
| **Manipulasi Tanggal** | `moment.js`, `date-fns` | TS: `Intl.DateTimeFormat` native <br> Py: `datetime`, `zoneinfo` <br> Dart: `DateTime` bawaan |
| **Fuzzy Matching Sederhana** | Library berat pihak ketiga | Python/Dart: Levenshtein distance native 25 baris |
| **Slugify String** | `slugify` npm | Native RegEx replacement (5 baris) |
| **Array/Object Utility** | `lodash`, `underscore` | Native ES2024: `map`, `filter`, `reduce`, `Object.groupBy` |

### B. Prinsip 2: Thin Controllers, Fat UseCases
- **Presentation / Controller:**
  - Maksimal **40 baris** per handler fungsi.
  - Tugasnya **HANYA 4**:
    1. Parse & validasi input DTO (Pydantic / Freezed / Zod).
    2. Ekstrak identitas user dari token auth.
    3. Eksekusi Use Case terkait.
    4. Format hasil ke HTTP Status Code / UI State.
  - **DILARANG:** Menulis query database, kalkulasi bisnis, atau pemanggilan AI di dalam Controller/Router!
- **Application / Use Case:**
  - Tempat seluruh logika bisnis, transaksi, orchestrasi AI, dan aturan klinis berpusat.

### C. Prinsip 3: Single Source of Truth & High Data Coherence
- Tipe data klinis harus seragam dan koheren antara Backend, Mobile, dan Database.
- Dilarang membuat tipe data "liar" (*ad-hoc dictionaries* / `any` di TypeScript / `dynamic` tanpa validasi di Dart).

---

## 4. STANDAR IMPLEMENTASI PER STACK FOLDER

---

### A. BACKEND (`backend/` - Python 3.11+ / FastAPI)

#### Struktur Direktori Wajib:
```text
backend/app/
├── core/                  # Konfigurasi env, security JWT, error handlers global
├── domain/                # 100% PURE PYTHON (No FastAPI, No Supabase)
│   ├── entities/          # PatientProfile, TriageSession, LabReading, SkinDiagnosis
│   ├── value_objects/     # BloodPressure, LOINCCode, RiskLevel
│   └── repositories/      # Interface abstrak: BaseKnowledgeRepo, BaseConsultationRepo
├── application/           # USE CASES (Business Logic)
│   ├── use_cases/         # ConductTriageUseCase, ParseLabDocumentUseCase, AssessWoundUseCase
│   └── dtos/              # Data Transfer Objects untuk komunikasi inter-layer
├── infrastructure/        # IMPLEMENTASI TEKNIS & EXTERNAL
│   ├── database/          # SupabaseClient, SupabaseConsultationRepository
│   ├── ai/                # GeminiApiClient, TFLiteModelRunner, GradCamEngine
│   └── external_apis/     # OpenStreetMapOverpassClient, BPOMDirectoryClient
└── presentation/          # FASTAPI WEB DELIVERY
    ├── api/
    │   └── v1/
    │       ├── routers/   # triage_router.py, lab_router.py, vision_router.py
    │       └── schemas/   # Request/Response Pydantic schemas (HTTP validation)
    └── dependencies.py    # Factory Dependency Injection (FastAPI Depends)
```

#### Contoh Kode Patuh Clean + Ponytail (Backend):

**1. Domain (Pure Python Entity & Repository Interface):**
```python
# backend/app/domain/entities/triage.py
from dataclasses import dataclass
from enum import Enum
from typing import List, Optional

class TriageUrgency(str, Enum):
    GREEN = "green"      # Penanganan mandiri / faskes primer
    YELLOW = "yellow"    # Evaluasi dokter dalam 24 jam
    RED = "red"          # Gawat Darurat (Ambulans 119)

@dataclass(frozen=True)
class TriageFinding:
    chief_complaint: str
    urgency: TriageUrgency
    cited_guidelines: List[str]
    is_emergency: bool = False

    def require_ambulance(self) -> bool:
        return self.urgency == TriageUrgency.RED
```

```python
# backend/app/domain/repositories/triage_repository.py
from abc import ABC, abstractmethod
from app.domain.entities.triage import TriageFinding

class TriageRepository(ABC):
    @abstractmethod
    async def save_finding(self, user_id: str, finding: TriageFinding) -> str:
        """Menyimpan hasil triage ke persistent storage."""
        pass
```

**2. Application (Fat UseCase):**
```python
# backend/app/application/use_cases/evaluate_triage.py
from app.domain.entities.triage import TriageFinding, TriageUrgency
from app.domain.repositories.triage_repository import TriageRepository

class EvaluateTriageUseCase:
    def __init__(self, triage_repo: TriageRepository, knowledge_searcher):
        self._triage_repo = triage_repo
        self._knowledge_searcher = knowledge_searcher

    async def execute(self, user_id: str, complaint: str, duration_days: int) -> TriageFinding:
        # ATURAN BISNIS MEDIS PONYTAIL: Cek Red Flag darurat sebelum panggil AI
        red_flags = {"nyeri dada tembus", "sesak napas berat", "penurunan kesadaran"}
        if any(rf in complaint.lower() for rf in red_flags):
            finding = TriageFinding(
                chief_complaint=complaint,
                urgency=TriageUrgency.RED,
                cited_guidelines=["Pedoman Triase Gawat Darurat Kemenkes RI 2022"],
                is_emergency=True
            )
            await self._triage_repo.save_finding(user_id, finding)
            return finding

        # Panggil RAG knowledge jika kondisi non-darurat
        guideline_chunks = await self._knowledge_searcher.search(complaint)
        urgency = TriageUrgency.YELLOW if duration_days > 3 else TriageUrgency.GREEN

        finding = TriageFinding(
            chief_complaint=complaint,
            urgency=urgency,
            cited_guidelines=[c.source_citation for c in guideline_chunks],
            is_emergency=False
        )
        await self._triage_repo.save_finding(user_id, finding)
        return finding
```

**3. Presentation (Thin Router - Maksimal 40 Baris):**
```python
# backend/app/presentation/api/v1/routers/triage_router.py
from fastapi import APIRouter, Depends, status
from app.presentation.api.v1.schemas.triage_schemas import TriageRequest, TriageResponse
from app.presentation.dependencies import get_triage_use_case
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.core.security import get_current_user_id

router = APIRouter(prefix="/triage", tags=["Triage"])

@router.post("/evaluate", response_model=TriageResponse, status_code=status.HTTP_200_OK)
async def evaluate_symptoms(
    payload: TriageRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: EvaluateTriageUseCase = Depends(get_triage_use_case),
):
    # Controller sangat tipis: Hanya delegate ke Use Case
    result = await use_case.execute(
        user_id=user_id,
        complaint=payload.complaint,
        duration_days=payload.duration_days,
    )
    return TriageResponse.from_domain(result)
```

---

### B. MOBILE (`mobile/` - Flutter Dart 3+)

#### Struktur Direktori Wajib:
```text
mobile/lib/
├── core/                  # Error failure types, design token theme (components.html), native utils
├── domain/                # 100% PURE DART (No Flutter UI, No Dio, No Supabase)
│   ├── entities/          # Patient, LabItem, SkinPrediction, SOAPDocument
│   └── repositories/      # Abstract Repository Contracts
├── data/                  # DATA & INFRASTRUCTURE
│   ├── models/            # Data models dengan factory fromJson/toJson
│   ├── datasources/       # TFLiteLocalRunner, MLKitOcrScanner, SupabaseRemoteSource
│   └── repositories/      # Implementasi konkret dari domain repository contracts
└── presentation/          # FLUTTER UI & WIDGETS
    ├── state/             # Riverpod Providers / BLoC Controllers (State Management)
    ├── screens/           # TriageScreen, LabScanScreen, DermaViewScreen
    └── widgets/           # GlassContainer, BentoGrid, WaveformRuler (Reusable UI)
```

#### Hukum Khusus Mobile:
1. **Tidak Boleh ada Logika AI atau Supabase di dalam `build()` Widget:**
   Widget hanya mendengarkan state dan merender tampilan. Pemrosesan TFLite atau ML Kit harus didelegasikan ke `Datasource` melalui `UseCase`.
2. **Offline-First Resilience:** Fitur TFLite dan ML Kit OCR wajib dapat dijalankan tanpa dependensi koneksi internet.

---

### C. WEB (`web/` - React 19 / TypeScript / Vite / Tailwind)

#### Struktur Direktori Wajib:
```text
web/src/
├── core/                  # Env config, base API fetcher client native
├── domain/                # Pure TypeScript Interfaces & Value Types
│   └── types.ts           # Consultation, LabResult, CitationMetadata
├── data/                  # DATA ACCESS
│   ├── api_client.ts      # Native Fetch wrapper (Anti Axios jika native cukup)
│   └── repositories/      # Implementasi fetcher data ke Backend / Supabase
├── application/           # HOOKS & CONTROLLERS (Fat Logic)
│   ├── useTriageSession.ts
│   └── useLabAnalysis.ts
└── presentation/          # REACT COMPONENTS & VIEWS
    ├── components/        # BentoGrid, Header, CitationDrawer, GlassCard
    └── pages/             # DashboardPage, LabVerificationPage, PitchDemoPage
```

#### Hukum Khusus Web (Ponytail Frontend):
1. **Zero Redundant NPM Packages:**
   - Gunakan `fetch` native standar browser (tidak perlu install `axios` jika hanya CRUD REST sederhana).
   - Gunakan `crypto.randomUUID()` native untuk key list unik.
2. **Separation of Presentation & Business Logic:**
   - Komponen UI tidak boleh memanggil `fetch()` secara langsung. Gunakan Custom Hook di folder `application/`.

---

## 5. TABEL PELANGGARAN BESAR (*ZERO TOLERANCE ANTI-PATTERNS*)

Berikut adalah hal-hal yang **langsung ditolak saat code review**:

| # | Pelanggaran Fatal | Alasan Ditolak | Cara yang Benar |
|---|---|---|---|
| 1 | Menulis SQL/Supabase query di dalam Controller atau UI Widget | Merusak Clean Architecture; UI terikat ke vendor DB. | Tulis query di `infrastructure/repositories/`, panggil via `UseCase`. |
| 2 | Menginstal library npm/pip/pub untuk fungsi < 40 baris | Ponytail Violation (Dependency Bloat & Vulnerability). | Tulis helper function murni (*pure function*) di file `core/utils/`. |
| 3 | Controller / Endpoint handler > 50 baris kode | Menandakan ada logika bisnis yang bocor ke controller. | Pindahkan logika bisnis ke `application/use_cases/`. |
| 4 | File di `domain/` mengimpor library luar (`fastapi`, `supabase`, dsb.) | Merusak independensi arsitektur. | Jadikan domain 100% pure native language. |
| 5 | Menggunakan tipe `any` (TS) atau `dynamic` (Dart) tanpa validasi | Melemahkan type safety sistem medis kritis. | Definisikan interface domain atau DTO schema eksplisit. |
| 6 | Memasukkan API Key / Supabase Key hardcode di kode | Pelanggaran fatal keamanan UU PDP. | Wajib dibaca via `core/config.py` atau `.env`. |

---

## 6. CHECKLIST MANDIRI PENGEMBANG SEBELUM COMMIT (*THE PRE-FLIGHT CHECK*)

Sebelum Anda melakukan `git commit` untuk fitur apapun, jalankan checklist ini:
- [ ] **Layer Check:** Apakah file baru saya berada di layer yang benar (`domain`, `application`, `infrastructure`, atau `presentation`)?
- [ ] **Dependency Check:** Apakah ada layer dalam yang mengimpor layer luar? (Wajib TIDAK ada).
- [ ] **Ponytail Check:** Apakah saya menginstal package/library baru? Bisakah tugas ini diselesaikan dengan native language tanpa library luar?
- [ ] **Controller Size:** Apakah controller/router saya < 40 baris dan hanya mendelegasikan tugas ke UseCase?
- [ ] **Type Safety:** Apakah seluruh input dan output memiliki skema tipe data ketat tanpa `any` / `dynamic` liar?

---
*Dokumen ini adalah komitmen arsitektural resmi MediCore AI. Setiap baris kode yang ditulis harus tunduk pada pedoman ini.*
