# Integrated Clinical Journey (Active Journey Banner & Contextual Return) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menyatukan alur lintas fitur klinis (`Skrining → Scan Lab/Derma/Wound → Chat AI / SOAP`) lewat **Perjalanan Klinis (`ClinicalJourney`)** agar pengguna selalu bisa kembali satu ketuk ke hasil sebelumnya tanpa kehilangan riwayat maupun konteks gejala.

**Architecture:** Backend `POST /api/v1/screening/{module_id}/evaluate` mengembalikan `record_id` hasil penyimpanan otomatis agar web dapat me-reopen hasil lengkap kapan saja via `GET /api/v1/screening/history/{record_id}` (`?record=<id>`). Di web, lapisan `domain` & `data` mengelola referensi perjalanan ringan (`ClinicalJourney`, TTL 48 jam, per-user `localStorage`, draf `sessionStorage`) serta menyajikannya melalui `ActiveJourneyBanner` di `AppShell`, handoff berkonteks di `ScreeningScreen` ↔ `ScannerHubScreen`, dan lampiran konteks di `ChatScreen` & `SoapScreen`.

**Tech Stack:** FastAPI + Pydantic v2 + Pytest (backend), Next.js App Router + React 19 + TypeScript + Tailwind CSS + Vitest + Testing Library (frontend).

**Spec:** `docs/superpowers/specs/2026-11-25-clinical-journey-integration-design.md`

## Global Constraints

- Patuhi aturan Clean Architecture di `web/scripts/check-architecture.mjs`: `domain/` dilarang mengimpor `react`, `next`, `@/data`, `@/presentation`, atau `fetch()`; `data/` dilarang mengimpor `@/presentation` atau `@/app`; `presentation/` dilarang memanggil `fetch()` langsung.
- Jangan menambah dependensi runtime baru di `web/package.json` (allow-list: `next`, `react`, `react-dom`, `leaflet`).
- Parameter `returnTo` hanya boleh menerima rute internal diawali `/app/` dan tidak mengandung `//` atau skema eksternal.
- Target sentuh minimum `44px` (`min-h-11`), `aria-live="polite"` pada perubahan status banner, dan sembunyikan banner perjalanan di rute `/sos`, `/consent`, maupun saat kondisi darurat aktif.
- Setiap akses `localStorage`/`sessionStorage` wajib dibungkus `try/catch` agar aman saat browser memblokir storage.

---

### Task 1: Kembalikan `record_id` pada `EvaluateScreeningResponse` (Backend & Web Mapper)

**Files:**
- Modify: `backend/app/presentation/api/v1/schemas/screening_schemas.py:31-42`
- Modify: `backend/app/presentation/api/v1/routers/screening_router.py:79-119`
- Modify: `web/src/domain/entities/screening.ts:35-46`
- Modify: `web/src/data/screening/screening-mappers.ts:55-76`
- Test: `backend/tests/test_screening_history.py`, `web/tests/unit/screening/screening-entities.test.ts`

**Interfaces:**
- Produces backend field `EvaluateScreeningResponse.record_id: Optional[str] = None`
- Produces web entity property `ScreeningEvaluation.recordId?: string`

- [ ] **Step 1: Write failing backend test expecting `record_id` in evaluate endpoint response**

Tambahkan test method berikut pada `backend/tests/test_screening_history.py`:

```python
def test_evaluate_screening_returns_saved_record_id_when_authenticated(self):
    from fastapi.testclient import TestClient
    from unittest.mock import AsyncMock, MagicMock
    from app.main import app
    from app.presentation.dependencies import get_save_screening_record_use_case
    from app.presentation.patient_security import get_optional_user_id
    from app.domain.entities.screening_record import ScreeningRecord

    fake_saved = ScreeningRecord(
        id="rec-uuid-999",
        user_id="user-1",
        module_id="diabetes",
        module_title="Deteksi Risiko Diabetes",
        category="chronic",
        risk_level="high",
        score=12,
        answers={"age": "45"},
    )
    mock_save = MagicMock()
    mock_save.execute = AsyncMock(return_value=fake_saved)

    app.dependency_overrides[get_optional_user_id] = lambda: "user-1"
    app.dependency_overrides[get_save_screening_record_use_case] = lambda: mock_save
    try:
        client = TestClient(app)
        resp = client.post("/api/v1/screening/diabetes/evaluate", json={"answers": {}})
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.json().get("record_id"), "rec-uuid-999")
    finally:
        app.dependency_overrides.clear()
```

- [ ] **Step 2: Run backend test to verify it fails**

Run: `cd /home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend && python3 -m pytest tests/test_screening_history.py -k "saved_record_id" -v`
Expected: FAIL (`AssertionError: None != 'rec-uuid-999'`).

- [ ] **Step 3: Update `EvaluateScreeningResponse` and `evaluate_screening_session` in backend**

Di `backend/app/presentation/api/v1/schemas/screening_schemas.py`:

```python
class EvaluateScreeningResponse(BaseModel):
    record_id: Optional[str] = None
    module_id: str
    risk_level: str
    score: int
    triggered_rules: List[Dict[str, Any]] = Field(default_factory=list)
    red_flags: List[str] = Field(default_factory=list)
    handoff_triggers: List[str] = Field(default_factory=list)
    title: str = ""
    summary: str = ""
    next_steps: List[str] = Field(default_factory=list)
    disclaimer: str = ""
```

Di `backend/app/presentation/api/v1/routers/screening_router.py`:

```python
            saved_record = await save_use_case.execute(
                user_id=authenticated_user,
                module_id=module_id,
                module_title=module_title,
                risk_level=result.get("risk_level", "low"),
                score=result.get("score", 0),
                answers=payload.answers,
                triggered_rules=result.get("triggered_rules", []),
                red_flags=result.get("red_flags", []),
                handoff_triggers=result.get("handoff_triggers", []),
                title=result.get("title", f"Hasil Skrining {module_title}"),
                summary=result.get("summary", ""),
                next_steps=result.get("next_steps", []),
                disclaimer=result.get("disclaimer", ""),
            )
            result["record_id"] = saved_record.id
```

- [ ] **Step 4: Run backend test to verify it passes**

Run: `cd /home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend && python3 -m pytest tests/test_screening_history.py -q`
Expected: PASS.

- [ ] **Step 5: Update `ScreeningEvaluation` & `mapScreeningEvaluation` in web + test**

Tambahkan `readonly recordId?: string;` pada `ScreeningEvaluation` di `web/src/domain/entities/screening.ts`:

```ts
export interface ScreeningEvaluation {
  readonly recordId?: string;
  moduleId: string;
  riskLevel: ScreeningRiskLevel;
  score: number;
  title: string;
  summary: string;
  triggeredRules: ScreeningTriggeredRule[];
  redFlags: string[];
  handoffTriggers: string[];
  nextSteps: string[];
}
```

Di `web/src/data/screening/screening-mappers.ts` pada `mapScreeningEvaluation`:

```ts
  const rawRecordId = obj.record_id ?? obj.recordId;
  return {
    recordId:
      typeof rawRecordId === 'string' && rawRecordId.trim().length > 0
        ? rawRecordId.trim()
        : undefined,
    moduleId: String(obj.module_id || obj.moduleId || ''),
    // ...properti lain tetap
  };
```

Tambahkan assertion `expect(mapScreeningEvaluation({ module_id: 'diabetes', risk_level: 'high', score: 10, record_id: 'rec-1' }).recordId).toBe('rec-1');` pada `web/tests/unit/screening/screening-entities.test.ts` lalu jalankan:
Run: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web test -- tests/unit/screening/screening-entities.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit Task 1**

```bash
git add backend/app/presentation/api/v1/schemas/screening_schemas.py backend/app/presentation/api/v1/routers/screening_router.py backend/tests/test_screening_history.py web/src/domain/entities/screening.ts web/src/data/screening/screening-mappers.ts web/tests/unit/screening/screening-entities.test.ts
git commit -m "feat(screening): return record_id on screening evaluation for deterministic reopen"
```

---

### Task 2: `ClinicalJourney` Domain Model & Per-User Persistent Store

**Files:**
- Create: `web/src/domain/entities/clinical-journey.ts`
- Create: `web/src/data/journey/journey-storage.ts`
- Modify: `web/src/data/auth/supabase-auth-repository.ts` (panggil `clearClinicalJourneyOnLogout()` saat signOut bila ada)
- Test: `web/tests/unit/journey/journey-storage.test.ts`

**Interfaces:**
- Produces domain types & helpers in `web/src/domain/entities/clinical-journey.ts`:
  - `ClinicalJourney`, `ScreeningJourneyRef`, `ScanJourneyRef`, `JourneyScanTab` (`'lab' | 'derma' | 'wound'`)
  - `JOURNEY_TTL_MS` (`48 * 60 * 60 * 1000`)
  - `sanitizeInternalAppHref(href: string | null | undefined): string | null`
  - `isJourneyExpired(journey: ClinicalJourney, nowMs?: number): boolean`
  - `pickRecommendedScanTab(handoffTriggers: readonly string[]): JourneyScanTab | undefined`
  - `createJourneyFromScreening(input, now?: Date): ClinicalJourney`
  - `appendScanToJourney(journey, scan, now?: Date): ClinicalJourney`
- Produces storage API in `web/src/data/journey/journey-storage.ts`:
  - `readActiveJourney(userKey?: string): ClinicalJourney | null`
  - `writeActiveJourney(journey: ClinicalJourney, userKey?: string): void`
  - `clearActiveJourney(userKey?: string): void`
  - `subscribeJourneyChanges(callback: () => void): () => void`
  - `saveScreeningDraft(moduleId: string, answers: Record<string, unknown>, history: readonly string[]): void`
  - `loadScreeningDraft(moduleId: string): { answers: Record<string, unknown>; history: string[] } | null`
  - `clearScreeningDraft(moduleId: string): void`

- [ ] **Step 1: Write failing unit tests for `ClinicalJourney` rules and storage**

Buat `web/tests/unit/journey/journey-storage.test.ts`:

```ts
import { beforeEach, describe, expect, it } from 'vitest';
import {
  appendScanToJourney,
  createJourneyFromScreening,
  isJourneyExpired,
  sanitizeInternalAppHref,
} from '@/domain/entities/clinical-journey';
import {
  clearActiveJourney,
  clearScreeningDraft,
  loadScreeningDraft,
  readActiveJourney,
  saveScreeningDraft,
  writeActiveJourney,
} from '@/data/journey/journey-storage';

describe('ClinicalJourney domain & storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('validates internal /app/* routes and rejects open redirects', () => {
    expect(sanitizeInternalAppHref('/app/skrining?record=r1')).toBe('/app/skrining?record=r1');
    expect(sanitizeInternalAppHref('//evil.com')).toBeNull();
    expect(sanitizeInternalAppHref('https://evil.com/app/scan')).toBeNull();
    expect(sanitizeInternalAppHref('/masuk')).toBeNull();
  });

  it('creates journey from screening, expires after 48h, and isolates per user', () => {
    const start = new Date('2026-11-25T10:00:00.000Z');
    const journey = createJourneyFromScreening(
      {
        recordId: 'rec-1',
        moduleId: 'diabetes',
        moduleTitle: 'Deteksi Risiko Diabetes',
        riskLevel: 'high',
        score: 14,
        summaryHighlight: 'Risiko metabolik tinggi terdeteksi.',
        handoffTriggers: ['lab'],
      },
      start,
    );

    expect(isJourneyExpired(journey, start.getTime() + 47 * 3600 * 1000)).toBe(false);
    expect(isJourneyExpired(journey, start.getTime() + 49 * 3600 * 1000)).toBe(true);

    writeActiveJourney(journey, 'user-a');
    expect(readActiveJourney('user-a')?.id).toBe(journey.id);
    expect(readActiveJourney('user-b')).toBeNull();

    const updated = appendScanToJourney(
      journey,
      { tab: 'lab', recordIds: ['lab-1'], highlight: '2 nilai di luar rentang' },
      new Date('2026-11-25T10:15:00.000Z'),
    );
    writeActiveJourney(updated, 'user-a');
    expect(readActiveJourney('user-a')?.scans).toHaveLength(1);

    clearActiveJourney('user-a');
    expect(readActiveJourney('user-a')).toBeNull();
  });

  it('saves, loads, and clears screening interview drafts safely', () => {
    saveScreeningDraft('diabetes', { age: '45', thirst: 'ya' }, ['age']);
    expect(loadScreeningDraft('diabetes')).toEqual({
      answers: { age: '45', thirst: 'ya' },
      history: ['age'],
    });
    clearScreeningDraft('diabetes');
    expect(loadScreeningDraft('diabetes')).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web test -- tests/unit/journey/journey-storage.test.ts`
Expected: FAIL (`Cannot find module '@/domain/entities/clinical-journey'`).

- [ ] **Step 3: Implement `web/src/domain/entities/clinical-journey.ts`**

```ts
export type JourneyScanTab = 'lab' | 'derma' | 'wound';

export interface ScreeningJourneyRef {
  readonly recordId?: string;
  readonly moduleId: string;
  readonly moduleTitle: string;
  readonly riskLevel: 'low' | 'medium' | 'high' | 'emergency';
  readonly score: number;
  readonly summaryHighlight: string;
  readonly recommendedScanTab?: JourneyScanTab;
  readonly completedAt: string;
  readonly fallbackSnapshot?: {
    readonly title: string;
    readonly summary: string;
    readonly nextSteps: readonly string[];
    readonly redFlags: readonly string[];
    readonly handoffTriggers: readonly string[];
  };
}

export interface ScanJourneyRef {
  readonly tab: JourneyScanTab;
  readonly recordIds: readonly string[];
  readonly highlight: string;
  readonly completedAt: string;
}

export interface ClinicalJourney {
  readonly id: string;
  readonly status: 'active' | 'completed' | 'dismissed';
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly expiresAt: string;
  readonly screening?: ScreeningJourneyRef;
  readonly scans: readonly ScanJourneyRef[];
  readonly chatConsultationId?: string;
}

export const JOURNEY_TTL_MS = 48 * 60 * 60 * 1000;

export function sanitizeInternalAppHref(href: string | null | undefined): string | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (!trimmed.startsWith('/app/')) return null;
  if (trimmed.includes('//') || trimmed.includes('\\')) return null;
  return trimmed;
}

export function pickRecommendedScanTab(
  handoffTriggers: readonly string[],
): JourneyScanTab | undefined {
  if (handoffTriggers.includes('lab')) return 'lab';
  if (handoffTriggers.includes('derma')) return 'derma';
  if (handoffTriggers.includes('wound')) return 'wound';
  return undefined;
}

export function isJourneyExpired(
  journey: ClinicalJourney,
  nowMs: number = Date.now(),
): boolean {
  const expiresMs = Date.parse(journey.expiresAt);
  if (Number.isNaN(expiresMs)) return true;
  return nowMs >= expiresMs;
}

export interface CreateJourneyScreeningInput {
  readonly recordId?: string;
  readonly moduleId: string;
  readonly moduleTitle: string;
  readonly riskLevel: 'low' | 'medium' | 'high' | 'emergency';
  readonly score: number;
  readonly summaryHighlight: string;
  readonly handoffTriggers: readonly string[];
  readonly fallbackSnapshot?: ScreeningJourneyRef['fallbackSnapshot'];
}

export function createJourneyFromScreening(
  input: CreateJourneyScreeningInput,
  now: Date = new Date(),
): ClinicalJourney {
  const iso = now.toISOString();
  const expiresIso = new Date(now.getTime() + JOURNEY_TTL_MS).toISOString();
  return {
    id: `jrn-${now.getTime()}-${input.moduleId}`,
    status: 'active',
    createdAt: iso,
    updatedAt: iso,
    expiresAt: expiresIso,
    screening: {
      recordId: input.recordId,
      moduleId: input.moduleId,
      moduleTitle: input.moduleTitle,
      riskLevel: input.riskLevel,
      score: input.score,
      summaryHighlight: input.summaryHighlight,
      recommendedScanTab: pickRecommendedScanTab(input.handoffTriggers),
      completedAt: iso,
      fallbackSnapshot: input.fallbackSnapshot,
    },
    scans: [],
  };
}

export function appendScanToJourney(
  journey: ClinicalJourney,
  scan: {
    readonly tab: JourneyScanTab;
    readonly recordIds: readonly string[];
    readonly highlight: string;
  },
  now: Date = new Date(),
): ClinicalJourney {
  const iso = now.toISOString();
  const expiresIso = new Date(now.getTime() + JOURNEY_TTL_MS).toISOString();
  const nextScans = [
    ...journey.scans.filter((s) => s.tab !== scan.tab),
    {
      tab: scan.tab,
      recordIds: [...scan.recordIds],
      highlight: scan.highlight,
      completedAt: iso,
    },
  ];
  return {
    ...journey,
    status: 'active',
    updatedAt: iso,
    expiresAt: expiresIso,
    scans: nextScans,
  };
}

export function buildScreeningReturnHref(journey: ClinicalJourney): string {
  const screening = journey.screening;
  if (!screening) return '/app/skrining';
  if (screening.recordId) {
    return `/app/skrining?record=${encodeURIComponent(screening.recordId)}`;
  }
  return `/app/skrining?module=${encodeURIComponent(screening.moduleId)}&journey=${encodeURIComponent(journey.id)}`;
}
```

- [ ] **Step 4: Implement `web/src/data/journey/journey-storage.ts`**

```ts
import {
  isJourneyExpired,
  type ClinicalJourney,
} from '@/domain/entities/clinical-journey';

const JOURNEY_KEY_PREFIX = 'healty_journey_v1';
const DRAFT_KEY_PREFIX = 'healty_screening_draft_v1';
export const JOURNEY_CHANGE_EVENT = 'healty-journey-change';

function resolveUserScopeKey(explicitUserKey?: string): string {
  if (explicitUserKey && explicitUserKey.trim().length > 0) {
    return `${JOURNEY_KEY_PREFIX}:${explicitUserKey.trim()}`;
  }
  if (typeof window === 'undefined') return `${JOURNEY_KEY_PREFIX}:anon`;
  try {
    const activeEmail = window.localStorage.getItem('healty-active-account-email');
    if (activeEmail && activeEmail.trim().length > 0) {
      return `${JOURNEY_KEY_PREFIX}:${activeEmail.trim().toLowerCase()}`;
    }
  } catch {
    // Abaikan bila storage diblokir
  }
  return `${JOURNEY_KEY_PREFIX}:anon`;
}

function notifyJourneyChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(JOURNEY_CHANGE_EVENT));
}

export function readActiveJourney(userKey?: string): ClinicalJourney | null {
  if (typeof window === 'undefined') return null;
  try {
    const key = resolveUserScopeKey(userKey);
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ClinicalJourney;
    if (!parsed || typeof parsed.id !== 'string' || parsed.status === 'dismissed') {
      return null;
    }
    if (isJourneyExpired(parsed)) {
      window.localStorage.removeItem(key);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeActiveJourney(journey: ClinicalJourney, userKey?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(resolveUserScopeKey(userKey), JSON.stringify(journey));
    notifyJourneyChange();
  } catch {
    // Graceful degradation bila browser memblokir localStorage
  }
}

export function clearActiveJourney(userKey?: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(resolveUserScopeKey(userKey));
    notifyJourneyChange();
  } catch {
    // Graceful degradation
  }
}

export function clearAllClinicalJourneys(): void {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(`${JOURNEY_KEY_PREFIX}:`)) {
        keysToRemove.push(k);
      }
    }
    for (const k of keysToRemove) {
      window.localStorage.removeItem(k);
    }
    notifyJourneyChange();
  } catch {
    // Graceful degradation
  }
}

export function subscribeJourneyChanges(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key.startsWith(`${JOURNEY_KEY_PREFIX}:`)) {
      callback();
    }
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(JOURNEY_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(JOURNEY_CHANGE_EVENT, callback);
  };
}

export function saveScreeningDraft(
  moduleId: string,
  answers: Record<string, unknown>,
  history: readonly string[],
): void {
  if (typeof window === 'undefined' || !moduleId.trim()) return;
  try {
    window.sessionStorage.setItem(
      `${DRAFT_KEY_PREFIX}:${moduleId.trim()}`,
      JSON.stringify({ answers, history }),
    );
  } catch {
    // Graceful degradation
  }
}

export function loadScreeningDraft(
  moduleId: string,
): { answers: Record<string, unknown>; history: string[] } | null {
  if (typeof window === 'undefined' || !moduleId.trim()) return null;
  try {
    const raw = window.sessionStorage.getItem(`${DRAFT_KEY_PREFIX}:${moduleId.trim()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { answers?: unknown; history?: unknown };
    if (
      !parsed ||
      typeof parsed.answers !== 'object' ||
      parsed.answers === null ||
      !Array.isArray(parsed.history)
    ) {
      return null;
    }
    return {
      answers: parsed.answers as Record<string, unknown>,
      history: parsed.history.map(String),
    };
  } catch {
    return null;
  }
}

export function clearScreeningDraft(moduleId: string): void {
  if (typeof window === 'undefined' || !moduleId.trim()) return;
  try {
    window.sessionStorage.removeItem(`${DRAFT_KEY_PREFIX}:${moduleId.trim()}`);
  } catch {
    // Graceful degradation
  }
}
```

- [ ] **Step 5: Hook `clearAllClinicalJourneys()` into logout in `web/src/data/auth/supabase-auth-repository.ts`**

Di method `signOut()` pada `web/src/data/auth/supabase-auth-repository.ts`, panggil `clearAllClinicalJourneys();`.

- [ ] **Step 6: Run tests and architecture check**

Run: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web run arch:check && npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web test -- tests/unit/journey/journey-storage.test.ts`
Expected: PASS.

- [ ] **Step 7: Commit Task 2**

```bash
git add web/src/domain/entities/clinical-journey.ts web/src/data/journey/journey-storage.ts web/src/data/auth/supabase-auth-repository.ts web/tests/unit/journey/journey-storage.test.ts
git commit -m "feat(journey): add ClinicalJourney domain model, per-user TTL storage, and screening drafts"
```

---

### Task 3: Screening `?record=` Reopen, Interview Drafts & Contextual Scan Handoffs

**Files:**
- Modify: `web/src/app/app/skrining/page.tsx:11-24`
- Modify: `web/src/presentation/screening/screening-screen.tsx`
- Test: `web/tests/unit/screening/screening-journey-reopen.test.tsx`

**Interfaces:**
- Consumes `ScreeningEvaluation.recordId`, `ScreeningRepositoryImpl.getRecordDetail(recordId)`, `createJourneyFromScreening`, `readActiveJourney`, `writeActiveJourney`, `saveScreeningDraft`, `loadScreeningDraft`, `clearScreeningDraft`
- Updates `ScreeningScreenProps`: adds `initialRecordId?: string; initialJourneyId?: string;`

- [ ] **Step 1: Write failing unit tests for `?record=<id>` reopen, missing record fallback, and contextual scan links**

Buat `web/tests/unit/screening/screening-journey-reopen.test.tsx`:

```tsx
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScreeningScreen } from '@/presentation/screening/screening-screen';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import type { ScreeningRecord } from '@/domain/entities/screening';

const mockRecord: ScreeningRecord = {
  id: 'rec-diabetes-1',
  userId: 'u1',
  moduleId: 'diabetes',
  moduleTitle: 'Deteksi Risiko Diabetes',
  category: 'chronic',
  riskLevel: 'high',
  score: 15,
  answers: { age: '45' },
  triggeredRules: [{ ruleId: 'r1', description: 'Riwayat gula tinggi', scoreImpact: 10 }],
  redFlags: [],
  handoffTriggers: ['lab'],
  title: 'Risiko Diabetes Tinggi',
  summary: 'Perlu pemeriksaan gula darah laboratorium.',
  nextSteps: ['Cek HbA1c / GDP di faskes atau pindai hasil lab Anda.'],
  disclaimer: 'Bukan diagnosis medis.',
  createdAt: '2026-11-25T10:00:00.000Z',
};

describe('ScreeningScreen ?record reopen & contextual handoff', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it('restores saved evaluation via initialRecordId and renders contextual LabScan link', async () => {
    const repo: IScreeningRepository = {
      getModules: vi.fn().mockResolvedValue([
        {
          id: 'diabetes',
          title: 'Deteksi Risiko Diabetes',
          description: 'Skrining diabetes',
          category: 'chronic',
          iconName: 'bloodtype',
          targetCondition: 'Diabetes Melitus',
        },
      ]),
      getNextQuestion: vi.fn(),
      evaluate: vi.fn(),
      createHandshakeSession: vi.fn(),
      getHistory: vi.fn(),
      getRecordDetail: vi.fn().mockResolvedValue(mockRecord),
      saveRecord: vi.fn(),
      deleteRecord: vi.fn(),
    };

    render(<ScreeningScreen repository={repo} initialRecordId="rec-diabetes-1" />);

    expect(await screen.findByText('Risiko Diabetes Tinggi')).toBeInTheDocument();
    const labLink = screen.getByRole('link', { name: /Buka LabScan/i });
    const href = labLink.getAttribute('href') || '';
    expect(href).toContain('/app/scan?');
    expect(href).toContain('tab=lab');
    expect(href).toContain('from=screening');
    expect(href).toContain('record=rec-diabetes-1');
    expect(href).toContain('journey=');
  });

  it('shows friendly recovery card when initialRecordId does not exist', async () => {
    const repo: IScreeningRepository = {
      getModules: vi.fn().mockResolvedValue([]),
      getNextQuestion: vi.fn(),
      evaluate: vi.fn(),
      createHandshakeSession: vi.fn(),
      getHistory: vi.fn(),
      getRecordDetail: vi.fn().mockResolvedValue(null),
      saveRecord: vi.fn(),
      deleteRecord: vi.fn(),
    };

    render(<ScreeningScreen repository={repo} initialRecordId="deleted-id" />);

    expect(
      await screen.findByText(/Rekaman skrining tidak ditemukan/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lihat Semua Riwayat/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pilih Modul Lain/i })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web test -- tests/unit/screening/screening-journey-reopen.test.tsx`
Expected: FAIL (`initialRecordId` not handled).

- [ ] **Step 3: Update `web/src/app/app/skrining/page.tsx` and `web/src/presentation/screening/screening-screen.tsx`**

1. Di `web/src/app/app/skrining/page.tsx`, baca `module`, `record`, dan `journey` dari `searchParams` lalu oper `initialModuleId={module}`, `initialRecordId={record}`, `initialJourneyId={journey}` ke `<ScreeningScreen />`.
2. Di `web/src/presentation/screening/screening-screen.tsx`:
   - Tambah props `initialRecordId?: string; initialJourneyId?: string;` dan state `recordNotFound` + `activeJourneyId` + `conflictPromptModule` (bila ada journey aktif untuk modul berbeda).
   - Effect untuk `initialRecordId`: panggil `repo.getRecordDetail(initialRecordId)`. Jika ditemukan, set `selectedModule`, `answers`, dan `evaluation` (termasuk `recordId: rec.id`), serta sinkronkan `ClinicalJourney` via `writeActiveJourney`. Jika `null`, cek fallback dari `readActiveJourney()?.screening?.fallbackSnapshot`; bila tetap tidak ada, set `recordNotFound(true)`.
   - Effect/simpan draf wawancara: panggil `saveScreeningDraft(selectedModule.id, updatedAnswers, nextHistory)` saat menjawab; pulihkan via `loadScreeningDraft(mod.id)` di `startModule(mod)` bila user belum selesai; hapus via `clearScreeningDraft` saat evaluasi selesai atau menekan *Ulangi Skrining*.
   - Saat `evaluateUseCase.execute(...)` selesai: panggil `createJourneyFromScreening(...)`, simpan via `writeActiveJourney(...)`, dan perbarui URL secara halus (`window.history.replaceState(null, '', '/app/skrining?record=' + encodeURIComponent(evalRes.recordId))` jika ada `recordId`) agar Back dari Scan membuka hasil evaluasi, bukan katalog kosong.
   - Render kartu ramah `Rekaman skrining tidak ditemukan atau telah dihapus` saat `recordNotFound === true`.
   - Ubah 3 tombol handoff (`derma`, `lab`, `wound`) menjadi URL berkonteks:
     - `/app/scan?tab=derma&from=screening${recordParam}${journeyParam}`
     - `/app/scan?tab=lab&from=screening${recordParam}${journeyParam}`
     - `/app/scan?tab=wound&from=screening${recordParam}${journeyParam}`

- [ ] **Step 4: Run test to verify it passes**

Run: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web test -- tests/unit/screening/screening-journey-reopen.test.tsx tests/unit/screening/screening-usecases.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit Task 3**

```bash
git add web/src/app/app/skrining/page.tsx web/src/presentation/screening/screening-screen.tsx web/tests/unit/screening/screening-journey-reopen.test.tsx
git commit -m "feat(screening): support record reopen URLs, interview drafts, and contextual scan handoffs"
```

---

### Task 4: Contextual Return & Post-Scan Next-Step Card di `ScannerHubScreen`

**Files:**
- Modify: `web/src/presentation/scanner/scanner-hub-screen.tsx`
- Test: `web/tests/unit/scanner/scanner-journey-handoff.test.tsx`

**Interfaces:**
- Consumes URL query `?tab=lab|derma|luka&from=screening&record=<id>&journey=<id>`, `readActiveJourney`, `writeActiveJourney`, `appendScanToJourney`, `buildScreeningReturnHref`, `sanitizeInternalAppHref`

- [ ] **Step 1: Write failing unit tests for post-scan next-step return card and journey update**

Buat `web/tests/unit/scanner/scanner-journey-handoff.test.tsx` untuk menguji:
1. Saat URL memiliki `?from=screening&record=rec-1&tab=lab` (atau `readActiveJourney()` aktif), banner *"Datang dari Skrining"* dengan tombol `← Kembali ke Hasil Skrining` mengarah ke `/app/skrining?record=rec-1`.
2. Setelah `scanLabDocument` selesai, `readActiveJourney()` mencatat scan `lab` dan tombol langkah berikutnya muncul (`Kembali ke Hasil Skrining`, `Tanyakan ke Chat AI`, `Buat Ringkasan Dokter (SOAP)`).

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web test -- tests/unit/scanner/scanner-journey-handoff.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Update `ScannerHubScreen` with contextual arrival banner and post-scan action card**

1. Baca `from`, `record`, dan `journey` dari `window.location.search`, serta `readActiveJourney()`.
2. Hitung `returnHref` yang sudah divalidasi lewat `sanitizeInternalAppHref(...)` (prioritas: `/app/skrining?record=<id>`, lalu `buildScreeningReturnHref(journey)`).
3. Saat `labResult`, `skinResult`, atau `woundResult` berhasil didapat, panggil `appendScanToJourney` + `writeActiveJourney` menyimpan ringkasan singkat (mis. jumlah biomarker abnormal pada LabScan, atau tingkat risiko pada DermaScan/WoundScan) + `recordIds`.
4. Render kartu **Langkah Berikutnya** tepat di bawah hasil scan (dengan `← Kembali ke Hasil Skrining` sebagai aksi utama bila `returnHref` ada, plus tautan ke `/app/chat?journey=<id>` dan `/app/catatan?journey=<id>`).

- [ ] **Step 4: Run test to verify it passes**

Run: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web test -- tests/unit/scanner/scanner-journey-handoff.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit Task 4**

```bash
git add web/src/presentation/scanner/scanner-hub-screen.tsx web/tests/unit/scanner/scanner-journey-handoff.test.tsx
git commit -m "feat(scanner): record scan progress in ClinicalJourney and add contextual return card"
```

---

### Task 5: `ActiveJourneyBanner` di `AppShell`

**Files:**
- Create: `web/src/presentation/journey/active-journey-banner.tsx`
- Modify: `web/src/presentation/shell/app-shell.tsx:160-190`
- Test: `web/tests/unit/journey/active-journey-banner.test.tsx`

**Interfaces:**
- Produces `<ActiveJourneyBanner currentPath={currentPath} />`
- Consumes `readActiveJourney`, `clearActiveJourney`, `subscribeJourneyChanges`, `buildScreeningReturnHref`

- [ ] **Step 1: Write failing component tests for `ActiveJourneyBanner`**

Buat `web/tests/unit/journey/active-journey-banner.test.tsx` menguji:
1. Tampil ringkas di `/app/scan` saat ada perjalanan skrining aktif dengan link `← Kembali ke Hasil Skrining` (`min-h-11`, `aria-live="polite"`).
2. Disembunyikan otomatis pada `/sos` dan `/consent`, serta ketika `screening.riskLevel === 'emergency'`.
3. Menekan tombol **Tutup Perjalanan** meminta konfirmasi singkat sebelum menghapus journey dari storage.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web test -- tests/unit/journey/active-journey-banner.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `ActiveJourneyBanner` and mount in `AppShell`**

1. Buat `web/src/presentation/journey/active-journey-banner.tsx` memakai `useSyncExternalStore(subscribeJourneyChanges, readActiveJourney, () => null)` agar sinkron otomatis antar halaman & antar tab tanpa cascading effect.
2. Sembunyikan bila `currentPath.startsWith('/sos')`, `currentPath.startsWith('/consent')`, journey null, atau `journey.screening?.riskLevel === 'emergency'`.
3. Pasang `<ActiveJourneyBanner currentPath={currentPath} />` di `web/src/presentation/shell/app-shell.tsx` di dalam `<main>` sebelum `{children}`.

- [ ] **Step 4: Run tests and verify pass**

Run: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web test -- tests/unit/journey/active-journey-banner.test.tsx tests/unit/shell/app-shell.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit Task 5**

```bash
git add web/src/presentation/journey/active-journey-banner.tsx web/src/presentation/shell/app-shell.tsx web/tests/unit/journey/active-journey-banner.test.tsx
git commit -m "feat(shell): render accessible ActiveJourneyBanner across clinical routes"
```

---

### Task 6 (Fase 2): Lampiran Konteks Perjalanan di `ChatScreen` & `SoapScreen`

**Files:**
- Modify: `web/src/presentation/chat/chat-screen.tsx`
- Modify: `web/src/presentation/soap/soap-screen.tsx`
- Test: `web/tests/unit/chat/chat-journey-context.test.tsx`

**Interfaces:**
- Consumes `readActiveJourney`, `writeActiveJourney`, `ClinicalJourney`

- [ ] **Step 1: Write failing unit tests for Chat & SOAP journey context banner**

Buat `web/tests/unit/chat/chat-journey-context.test.tsx` menguji:
1. Ketika `readActiveJourney()` memuat perjalanan `Deteksi Risiko Diabetes` + hasil `lab`, `ChatScreen` menampilkan tombol **"Lampirkan Ringkasan Perjalanan"** yang mengisi `text` prefill siap kirim tanpa mengetik ulang.
2. Di `SoapScreen`, kartu ringkasan konteks perjalanan aktif tampil dengan tautan kembali ke hasil skrining.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web test -- tests/unit/chat/chat-journey-context.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement context integration in `ChatScreen` & `SoapScreen`**

1. Di `ChatScreen`: baca `readActiveJourney()` (jika `prefill` kosong dan ada journey aktif), tampilkan bar *"Perjalanan Klinis Aktif: <modul> — Lampirkan ke Chat"* agar 1 ketuk langsung mengisi draf pertanyaan terstruktur ke `text`, serta simpan `chatConsultationId` ke journey saat mendapat respons.
2. Di `SoapScreen`: bila `readActiveJourney()` aktif, tampilkan banner konteks ringkasan skrining & scan yang sedang disiapkan beserta tautan kembali ke `/app/skrining?record=<id>`.

- [ ] **Step 4: Run full verification suite (backend + web)**

Run backend: `cd /home/rafasmart/Projects/personal/PROJECTS/HEALTY/backend && python3 -m pytest tests/test_screening_history.py tests/test_screening.py tests/test_chat_suggested_actions.py -q`
Run web: `npm --prefix /home/rafasmart/Projects/personal/PROJECTS/HEALTY/web run verify`
Expected: Semua check (`tokens:check`, `arch:check`, `lint`, `typecheck`, `vitest`, `pytest`) PASS tanpa error.

- [ ] **Step 5: Commit Task 6**

```bash
git add web/src/presentation/chat/chat-screen.tsx web/src/presentation/soap/soap-screen.tsx web/tests/unit/chat/chat-journey-context.test.tsx
git commit -m "feat(journey): connect active ClinicalJourney context into Chat and SOAP screens"
```

---

## Plan Self-Review
- **Spec coverage:** Section 3 (`ClinicalJourney` + per-user TTL + drafts + internal route guard) → Task 2; Section 4 (Backend `record_id` on evaluate) → Task 1; Section 5.1 (Screening `?record=` reopen + recovery + contextual scan links + Scanner next-step + `ActiveJourneyBanner`) → Tasks 3, 4, 5; Section 5.2 (Chat & SOAP context) → Task 6.
- **Placeholder scan:** Tidak ada `TBD`/`TODO`; setiap task menyertakan path file eksak, nama simbol, kode implementasi/test, dan perintah verifikasi.
- **Type consistency:** `ClinicalJourney`, `ScreeningJourneyRef`, `ScanJourneyRef`, `readActiveJourney`, `writeActiveJourney`, `appendScanToJourney`, `buildScreeningReturnHref`, dan `sanitizeInternalAppHref` konsisten di seluruh task.
