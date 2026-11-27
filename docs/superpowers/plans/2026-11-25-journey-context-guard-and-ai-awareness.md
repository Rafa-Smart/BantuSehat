# Journey Context Guard Pop-up & Screening-Aware Clinical AI Chatbot Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ensure patients in an active clinical screening journey see a clear context-guard confirmation modal when navigating to other features (Chat AI, LabScan/DermaScan/WoundScan, etc.) and ensure the Clinical AI Chatbot automatically receives structured screening facts, enriches RAG queries, avoids repeating answered questions, and renders contextual suggested actions.

**Architecture:** Clean/Ponytail Architecture across Backend (FastAPI: thin `triage_router` → fat `ConductClinicalChatUseCase` → `BaseClinicalAIService` adapters) and Web (Next.js: pure TS domain helpers in `domain/entities/clinical-journey.ts` → `data/` storage & chat repository → `presentation/` modal guard, `AppShell` navigation interception, and `ChatScreen` auto-context injection). Zero new external dependencies.

**Tech Stack:** Python 3.14 / FastAPI / Pydantic / pytest (Backend), TypeScript / Next.js 16 / React 19 / Vitest (Web).

**Spec:** `docs/superpowers/specs/2026-11-25-journey-context-guard-and-ai-awareness-design.md`

## Global Constraints

- **Ponytail & Clean Architecture:** No `fetch()` or `localStorage`/`sessionStorage` inside `web/src/domain/` or `web/src/presentation/` (`npm run arch:check` must pass). Keep FastAPI router endpoints `< 40` lines (`test_ponytail_architecture.py` must pass).
- **Zero new npm/pip dependencies:** Pure TypeScript and standard Python only.
- **Privacy (UU PDP):** Never send NIK, full name, or PII in `screening_context`.
- **Backward Compatibility:** Direct `/app/chat` without an active journey continues to work identically (`screening_context = None`).
- **TDD:** Write failing test first, verify failure, implement minimal code, verify pass.

---

### Task 1: Backend DTOs, Schemas, & Thin Router (`ScreeningContextSchema` → `ClinicalChatInput`)

**Files:**
- Modify: `backend/app/application/dtos/chat_dtos.py:8-15`
- Modify: `backend/app/presentation/api/v1/schemas/chat_schemas.py:29-42`
- Modify: `backend/app/presentation/api/v1/routers/triage_router.py:80-101`
- Test: `backend/tests/unit/test_chat_screening_context_schema.py` (create)

**Interfaces:**
- Produces:
  - `ScreeningAnsweredFactDTO(question_id: str, label: Optional[str], answer_summary: str)`
  - `ScreeningContextDTO(module_id: str, module_title: str, risk_level: str, score: int, summary_highlight: str, recommended_scan_tab: Optional[str] = None, known_duration_days: Optional[int] = None, known_pain_scale: Optional[int] = None, red_flags: List[str] = [], triggered_rules: List[str] = [], answered_facts: List[ScreeningAnsweredFactDTO] = [])`
  - `ClinicalChatInput.screening_context: Optional[ScreeningContextDTO] = None`
  - `ChatRequest.screening_context: Optional[ScreeningContextSchema] = None`

- [ ] **Step 1: Write the failing test**

Create `backend/tests/unit/test_chat_screening_context_schema.py`:
```python
from app.presentation.api.v1.schemas.chat_schemas import ChatRequest


def test_chat_request_accepts_structured_screening_context():
    req = ChatRequest(
        message="Langkah aman selanjutnya apa?",
        screening_context={
            "module_id": "dengue",
            "module_title": "Skrining Demam Berdarah (DBD)",
            "risk_level": "medium",
            "score": 4,
            "summary_highlight": "Demam 2 hari tanpa tanda syok",
            "recommended_scan_tab": "lab",
            "known_duration_days": 2,
            "answered_facts": [
                {
                    "question_id": "fever_duration",
                    "label": "Lama demam",
                    "answer_summary": "1-2 hari",
                }
            ],
        },
    )
    assert req.screening_context is not None
    assert req.screening_context.module_id == "dengue"
    assert req.screening_context.known_duration_days == 2
    assert len(req.screening_context.answered_facts) == 1
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/unit/test_chat_screening_context_schema.py -v`
Expected: FAIL (`extra_forbidden` or `AttributeError: 'ChatRequest' object has no attribute 'screening_context'`).

- [ ] **Step 3: Implement DTOs, Schemas, and Router mapping**

In `backend/app/application/dtos/chat_dtos.py`, add `ScreeningAnsweredFactDTO` and `ScreeningContextDTO` (frozen dataclasses) and `screening_context: Optional[ScreeningContextDTO] = None` on `ClinicalChatInput`.
In `backend/app/presentation/api/v1/schemas/chat_schemas.py`, add `ScreeningAnsweredFactSchema` and `ScreeningContextSchema` with `to_dto()` helper (so `triage_router.py` stays `< 40` lines!), and `screening_context: Optional[ScreeningContextSchema] = None` on `ChatRequest`.
In `backend/app/presentation/api/v1/routers/triage_router.py:88-94`, pass `screening_context=payload.screening_context.to_dto() if payload.screening_context else None` into `ClinicalChatInput`.

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest backend/tests/unit/test_chat_screening_context_schema.py -v`
Expected: PASS.

---

### Task 2: Backend Fat Use Case (`ConductClinicalChatUseCase` — Auto-Resolve Facts, Skip Redundant Questions, Enrich RAG, Contextual Actions)

**Files:**
- Modify: `backend/app/application/use_cases/conduct_clinical_chat.py:48-435`
- Test: `backend/tests/unit/test_conduct_clinical_chat_screening_awareness.py` (create)

**Interfaces:**
- Consumes: `ClinicalChatInput.screening_context`
- Produces:
  - Auto-resolved `effective_duration_days` & `effective_pain_scale` passed to triage & `_augment_follow_up_questions`
  - Enriched RAG query (`f"{ctx.module_title}. Risiko {ctx.risk_level}. {inp.message}"` when `screening_context` is present)
  - `screening_context_dict` passed to `self._gemini_service.generate_clinical_response(..., screening_context=...)`
  - Smart `_augment_follow_up_questions`: skips duration if `effective_duration_days is not None` or `answered_facts` mentions duration/lama/hari; skips pain if `effective_pain_scale is not None` or `screening_context` is present without pain need; caps follow-up questions to 2 when `screening_context` is present.
  - Smart `_build_suggested_actions`: skips `_match_screening_action` if it matches `screening_context.module_id`, and prioritizes `recommended_scan_tab` (`/app/scan?tab=...`) when present.

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/unit/test_conduct_clinical_chat_screening_awareness.py` covering:
1. `test_skips_duration_followup_when_screening_context_has_known_duration`
2. `test_still_asks_duration_when_no_screening_context_and_no_duration_days`
3. `test_enriches_rag_embedding_query_with_screening_module_title`
4. `test_suggested_actions_avoid_duplicate_module_and_add_recommended_scan`

- [ ] **Step 2: Run tests to verify they fail**

Run: `pytest backend/tests/unit/test_conduct_clinical_chat_screening_awareness.py -v`
Expected: FAIL.

- [ ] **Step 3: Implement logic in `ConductClinicalChatUseCase`**

Update `conduct_clinical_chat.py`:
- Add helper `_resolve_effective_parameters(inp)` returning `(duration_days, pain_scale)`.
- Add helper `_build_rag_query(inp)` combining `module_title`, `risk_level`, and `inp.message` when `screening_context` exists.
- Pass `screening_context` dict (if present) to `_gemini_service.generate_clinical_response`.
- Update `_augment_follow_up_questions` to check `screening_context` facts (`durasi`, `lama`, `hari`, `sejak`) and cap at 2 questions when `screening_context` is active.
- Update `_build_suggested_actions` to exclude `screening_context.module_id` and include `recommended_scan_tab` (`/app/scan?tab=...`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `pytest backend/tests/unit/test_conduct_clinical_chat_screening_awareness.py backend/tests/unit/test_ponytail_architecture.py -v`
Expected: PASS.

---

### Task 3: Backend AI Providers (`BaseClinicalAIService`, `GeminiClinicalService`, `GroqClinicalService` Prompt Awareness)

**Files:**
- Modify: `backend/app/domain/repositories/base_clinical_ai_service.py:13-17`
- Modify: `backend/app/infrastructure/ai/gemini_clinical_service.py:23-44,90-146`
- Modify: `backend/app/infrastructure/ai/groq_clinical_service.py:42-100`
- Test: `backend/tests/unit/test_ai_service_screening_prompt.py` (create)

**Interfaces:**
- Produces:
  - `generate_clinical_response(..., screening_context: Optional[dict] = None) -> str`
  - Shared prompt/context formatter helper (no duplicated logic between Gemini & Groq!)

- [ ] **Step 1: Write the failing test**

Create `backend/tests/unit/test_ai_service_screening_prompt.py` verifying:
- `CLINICAL_SYSTEM_PROMPT` explicitly instructs not to repeat questions already answered in `KONTEKS SKRINING PASIEN`.
- `format_screening_context_block(screening_context)` produces a sanitized JSON block `KONTEKS SKRINING PASIEN (fakta yang sudah dijawab pasien): ...` when `screening_context` is provided, and empty string when `None`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest backend/tests/unit/test_ai_service_screening_prompt.py -v`
Expected: FAIL.

- [ ] **Step 3: Implement shared `format_screening_context_block` & update `CLINICAL_SYSTEM_PROMPT`, Gemini, and Groq**

In `gemini_clinical_service.py`:
- Add `format_screening_context_block(screening_context: Optional[dict]) -> str`.
- Update `CLINICAL_SYSTEM_PROMPT` with explicit rules:
  - Acknowledge screening context warmly & concisely at the start.
  - Never repeat questions already answered in `KONTEKS SKRINING PASIEN`.
  - Ask at most 1–2 genuinely new clarifying questions (or 0 if context is already sufficient).
- Include `screening_block` in `request_text` in both `GeminiClinicalService.generate_clinical_response` and `GroqClinicalService._call_groq_chat`.
- Update `BaseClinicalAIService.generate_clinical_response` signature with `screening_context: Optional[dict] = None`.

- [ ] **Step 4: Run all backend tests**

Run: `pytest backend/tests/ -v`
Expected: All backend tests PASS.

---

### Task 4: Web Domain — `ScreeningJourneyRef` Facts & `extractScreeningFactsForChat`

**Files:**
- Modify: `web/src/domain/entities/clinical-journey.ts:1-157`
- Test: `web/tests/unit/journey/clinical-journey-facts.test.ts` (create)

**Interfaces:**
- Produces:
  - `ScreeningAnsweredFact { readonly questionId: string; readonly label?: string; readonly answerSummary: string }`
  - Extended `ScreeningJourneyRef` with optional `answeredFacts`, `knownDurationDays`, `knownPainScale`, `redFlags`, `triggeredRules`
  - `extractScreeningFactsForChat(answers: Record<string, unknown>, questions?: readonly ScreeningQuestion[]): { answeredFacts: ScreeningAnsweredFact[]; knownDurationDays?: number; knownPainScale?: number }`
  - `buildScreeningContextForChat(journey: ClinicalJourney): ChatScreeningContext | undefined`

- [ ] **Step 1: Write the failing tests**

Create `web/tests/unit/journey/clinical-journey-facts.test.ts` testing:
1. Extracting `knownDurationDays` from answers like `{ duration: 'lt_2_days' }`, `{ lama_demam: '3_6_days' }`, `{ duration_days: 4 }`, `{ onset: '>= 1 minggu' }`.
2. Extracting `answeredFacts` with human-readable summaries (arrays joined, booleans/options formatted, no empty entries).
3. `buildScreeningContextForChat(journey)` returns structured context when `journey.screening` exists and `undefined` otherwise.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/journey/clinical-journey-facts.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement pure TypeScript helpers in `web/src/domain/entities/clinical-journey.ts`**

Add `ScreeningAnsweredFact`, `ChatScreeningContext`, `extractScreeningFactsForChat`, and `buildScreeningContextForChat`, and update `CreateJourneyScreeningInput` & `createJourneyFromScreening` to accept and store optional `answeredFacts`, `knownDurationDays`, `knownPainScale`, `redFlags`, `triggeredRules`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run tests/unit/journey/clinical-journey-facts.test.ts`
Expected: PASS.

---

### Task 5: Web Screening & Chat Data Integration (Auto-Send `screeningContext`)

**Files:**
- Modify: `web/src/presentation/screening/screening-screen.tsx:125-225,268-276,409-417`
- Modify: `web/src/domain/repositories/chat-repository.ts`
- Modify: `web/src/domain/usecases/conduct-clinical-chat.ts`
- Modify: `web/src/data/chat/chat-client.ts`
- Modify: `web/src/data/chat/chat-repository-impl.ts`
- Modify: `web/src/presentation/chat/chat-screen.tsx:93-160,215-260,535-635`
- Test: `web/tests/unit/chat/chat-screening-context.test.tsx` (create)

**Interfaces:**
- Consumes: `extractScreeningFactsForChat`, `buildScreeningContextForChat`
- Produces:
  - `ScreeningScreen` records `questionLabels` during interview and passes `answeredFacts`, `knownDurationDays`, `knownPainScale`, `redFlags`, `triggeredRules` into `createJourneyFromScreening`.
  - `ConductClinicalChatUseCase.execute` accepts optional `screeningContext?: ChatScreeningContext` and forwards it cleanly.
  - `ChatRepositoryImpl` maps `screeningContext` to snake_case `screening_context` in `PostChatMessagePayload`.
  - `ChatScreen` auto-attaches `buildScreeningContextForChat(activeJourney)` and auto-resolves `durationDays` / `painScale` when sending messages (plus a dismissible context badge *"Terhubung dengan Skrining [Nama Modul]"* so users can optionally detach context).

- [ ] **Step 1: Write the failing test**

Create `web/tests/unit/chat/chat-screening-context.test.tsx` verifying:
- `ChatRepositoryImpl.sendClinicalMessage` serializes `screeningContext` to `screening_context` snake_case payload.
- `ChatScreen` with an active `ClinicalJourney` automatically sends `screeningContext` and `durationDays` on `sendClinicalMessage` without requiring the user to click a manual attach button.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/chat/chat-screening-context.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement Screening fact capture & Chat auto-context wiring**

Update `screening-screen.tsx`, `chat-repository.ts`, `conduct-clinical-chat.ts`, `chat-client.ts`, `chat-repository-impl.ts`, and `chat-screen.tsx`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run tests/unit/chat/chat-screening-context.test.tsx`
Expected: PASS.

---

### Task 6: Web Journey Context Guard Pop-up (`JourneyContextGuardModal` + `AppShell` + `ScreeningResultView`)

**Files:**
- Create: `web/src/presentation/journey/journey-context-guard-modal.tsx`
- Modify: `web/src/presentation/shell/app-shell.tsx:48-135,190-220`
- Modify: `web/src/presentation/screening/components/screening-result-view.tsx:15-75,200-350`
- Test: `web/tests/unit/journey/journey-context-guard-modal.test.tsx` (create)

**Interfaces:**
- Consumes: `useActiveJourney()`, `clearActiveJourney()`, `hasActiveScreeningDraft()` (in `journey-storage.ts`, keeping `localStorage` strictly in `data/`)
- Produces:
  - `JourneyContextGuardModal({ open, journeyTitle, riskLevel, targetLabel, onContinueContext, onStartFresh, onCancel })`
  - `AppShell` intercepts sidebar/dock navigation to `/app/chat`, `/app/scan`, `/app/pindai`, `/app/radar`, `/app/catatan` when leaving `/app/skrining` with an active journey (or active screening draft), showing `JourneyContextGuardModal` before routing:
    - **Lanjutkan dalam Konteks Ini** → routes to `<target>?journey=<id>`
    - **Akhiri Konteks & Mulai Baru** → calls `clearActiveJourney()` and routes to `<target>`
    - **Tetap di Sini** → closes modal
  - `ScreeningResultView` uses the same guard or carries `?journey=<id>` cleanly when clicking Chat AI / Scan buttons.

- [ ] **Step 1: Write the failing test**

Create `web/tests/unit/journey/journey-context-guard-modal.test.tsx` testing:
1. Modal renders journey title, target destination label, and the 3 actions ("Lanjutkan dalam Konteks Ini", "Akhiri Konteks & Mulai Baru", "Tetap di Sini").
2. Clicking "Lanjutkan dalam Konteks Ini" invokes `onContinueContext`.
3. Clicking "Akhiri Konteks & Mulai Baru" invokes `onStartFresh`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run tests/unit/journey/journey-context-guard-modal.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement `JourneyContextGuardModal` and wire into `AppShell` & `ScreeningResultView`**

Create `journey-context-guard-modal.tsx`, add `hasActiveScreeningDraft` if needed in `journey-storage.ts`, and wire interception in `AppShell` and `ScreeningResultView`.

- [ ] **Step 4: Run full verification across Web & Backend**

Run:
- `cd web && npm run verify` (`tokens:check && arch:check && lint && typecheck && vitest run`)
- `pytest backend/tests/ -v`
Expected: 100% PASS with zero errors.
