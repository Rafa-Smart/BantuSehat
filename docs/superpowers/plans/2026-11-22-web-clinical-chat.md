# Plan 6: Layar Chat Klinis, Wawancara RAG, Sitasi Transparan & Fitur Suara (/app/chat) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Membangun subsistem Chat Klinis HEALTY Web (`/app/chat`) dengan paritas 1:1 terhadap Flutter mobile client (`mobile/lib/presentation/screens/chat_screen.dart`), mendukung wawancara RAG KMK 1186/2022, sitasi transparan resmi Kemenkes/BPOM/WHO, deteksi Red-Flag Kedaruratan Medis (119), input suara Web Speech STT, output suara TTS, penyetelan parameter klinis (nyeri & durasi), dan integrasi saran pengingat obat 1-ketuk.

**Architecture:** Clean Architecture + Ponytail Architecture (Pure TypeScript, zero external UI libraries). Domain terisolasi dari React/Next/Fetch; Data menangani kontrak DTO backend Hugging Face dan penyimpanan offline; Presentation mengimplementasikan komponen UI reaktif 1:1 terhadap Flutter mobile client; App Router route tipis (<40 baris).

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS v4, Native Web Speech API (`SpeechRecognition`, `speechSynthesis`), Vitest.

**Spec:** `docs/superpowers/specs/2026-11-22-nextjs-web-master-plan.md` (Fase 6: Irisan 6b)

## Global Constraints

- **Paritas 1:1:** Tata letak, tipografi, warna triase, radius, bayangan, dan teks bahasa Indonesia identik dengan `chat_screen.dart`.
- **Clean Architecture Boundary:** `scripts/check-architecture.mjs` harus lulus 100%. Tidak ada `fetch` di domain atau presentation.
- **Ponytail Rule:** Tidak ada library eksternal baru (tidak ada lucide, framer-motion, react-hook-form, speech-recognition npm packages).
- **Bahasa Indonesia Sahaja:** Seluruh copy UI, pesan kesalahan, badge triase, dan instruksi kedaruratan memakai Bahasa Indonesia klinis yang tepat.
- **Graceful Web Speech API:** Feature detection untuk Web Speech API — jika browser tidak mendukung STT/TTS, tombol mikrofon/suara dinonaktifkan atau disembunyikan dengan pesan ramah tanpa crash.

---

### File Structure Map

```
web/
├── src/
│   ├── domain/
│   │   ├── entities/
│   │   │   └── chat.ts                                 # TriageUrgencyLevel, ClinicalCitation, ChatMessage, ChatConversationHistory
│   │   ├── repositories/
│   │   │   └── chat-repository.ts                      # IChatRepository interface
│   │   └── usecases/
│   │       └── conduct-clinical-chat.ts                # ConductClinicalChatUseCase (fat use case, input sanitization)
│   ├── data/
│   │   └── chat/
│   │       ├── chat-mappers.ts                         # Strict DTO mappers & contract validation
│   │       ├── chat-client.ts                          # Network client calling /api/healty/triage/*
│   │       └── chat-repository-impl.ts                 # IChatRepository implementation with offline resilience
│   ├── presentation/
│   │   ├── components/
│   │   │   └── icons.tsx                               # Add TuneIcon, MicIcon, StopCircleIcon, VolumeUpIcon, PhoneInTalkIcon, CopyIcon, BookmarkOutlineIcon
│   │   └── chat/
│   │       ├── speech-recognition.ts                   # Native Web Speech STT wrapper
│   │       ├── speech-synthesis.ts                     # Native Web Speech TTS wrapper & markdown strippers
│   │       ├── clinical-scope-banner.tsx               # Disclaimer banner
│   │       ├── red-flag-emergency-notice.tsx           # Kedaruratan banner + tel:119 action
│   │       ├── starter-prompts.tsx                     # Example starter prompts chips
│   │       ├── clinical-parameters-dialog.tsx          # Pain scale & complaint duration bottom sheet/modal
│   │       ├── reminder-suggestion-dialog.tsx          # 1-tap medication reminder scheduling dialog
│   │       ├── chat-message-bubble.tsx                 # User & AI bubbles with citations, TTS, copy, & urgency badge
│   │       ├── chat-composer.tsx                       # Textarea, STT mic button, tune button, send button
│   │       └── chat-screen.tsx                         # Master Chat screen component
│   └── app/
│       └── (app)/app/chat/
│           └── page.tsx                                # Thin route wrapped in AppShell (currentPath="/app/chat")
└── tests/
    └── unit/
        ├── chat/
        │   ├── chat-entities.test.ts                   # Tests for urgency enum, citation formatting, initial messages
        │   ├── chat-mappers.test.ts                    # Tests for strict contract validation (valid, emergency, invalid)
        │   ├── chat-usecases.test.ts                   # Tests for sanitization, validation, execution
        │   ├── speech-services.test.ts                 # Tests for speech text cleaning and fallbacks
        │   ├── chat-components.test.tsx                # Tests for message bubbles, emergency banner, parameters
        │   └── chat-screen.test.tsx                    # Tests for master chat screen interactions
        └── contract/
            └── chat-contract.test.ts                   # Contract compatibility tests matching Flutter chat_repository_test
```

---

### Task 1: Domain Entities, Repositories & Use Cases

**Files:**
- Create: `web/src/domain/entities/chat.ts`
- Create: `web/src/domain/repositories/chat-repository.ts`
- Create: `web/src/domain/usecases/conduct-clinical-chat.ts`
- Test: `web/tests/unit/chat/chat-entities.test.ts`
- Test: `web/tests/unit/chat/chat-usecases.test.ts`

**Interfaces:**
- Produces:
  - `TriageUrgencyLevel`: `'unknown' | 'green' | 'yellow' | 'red'`
  - `getTriageUrgencyDisplayName(level: TriageUrgencyLevel): string`
  - `ClinicalCitation`: `{ sourceTitle: string; sourceChapter: string; pageNumber: number; sourceUrl: string; formatted: string }`
  - `ChatMessage`: `{ id: string; consultationId?: string; conversationPersisted?: boolean; sender: 'user' | 'ai'; text: string; timestamp: Date; urgency: TriageUrgencyLevel; isEmergency: boolean; isError?: boolean; emergencyInstruction?: string; citations: ClinicalCitation[] }`
  - `ChatConversationHistory`: `{ consultationId: string; messages: ChatMessage[]; urgency: TriageUrgencyLevel; isEmergency: boolean; emergencyInstruction?: string }`
  - `IChatRepository`: `{ loadLatestHistory(): Promise<ChatConversationHistory | null>; sendClinicalMessage(params: ...): Promise<ChatMessage> }`
  - `ConductClinicalChatUseCase`: `{ loadLatestHistory(): Promise<...>; execute(params: ...): Promise<ChatMessage> }`

- [ ] **Step 1: Write failing tests for domain entities and use cases**
- [ ] **Step 2: Run test to verify failure (`npm run test tests/unit/chat/chat-entities.test.ts tests/unit/chat/chat-usecases.test.ts`)**
- [ ] **Step 3: Implement domain entities, repository interface, and fat use case**
- [ ] **Step 4: Run tests to verify they pass**
- [ ] **Step 5: Commit changes (`feat(chat): implement domain entities, repository contracts, and use cases`)**

---

### Task 2: Data Layer — Strict Mappers & Chat Repository

**Files:**
- Create: `web/src/data/chat/chat-mappers.ts`
- Create: `web/src/data/chat/chat-client.ts`
- Create: `web/src/data/chat/chat-repository-impl.ts`
- Test: `web/tests/unit/chat/chat-mappers.test.ts`
- Test: `web/tests/contract/chat-contract.test.ts`

**Interfaces:**
- Consumes: `ChatMessage`, `ChatConversationHistory`, `ClinicalCitation`, `TriageUrgencyLevel`, `IChatRepository`
- Produces:
  - `mapClinicalCitation(raw: unknown): ClinicalCitation`
  - `parseClinicalChatResponse(res: unknown, receivedAt?: Date): ChatMessage`
  - `parseClinicalChatHistoryResponse(response: unknown): ChatConversationHistory | null`
  - `ChatRepositoryImpl` implementing `IChatRepository`

- [ ] **Step 1: Write failing mapper and contract tests (matching Flutter `chat_repository_impl_test.dart` invariant validations)**
- [ ] **Step 2: Run test to verify failure (`npm run test tests/unit/chat/chat-mappers.test.ts tests/contract/chat-contract.test.ts`)**
- [ ] **Step 3: Implement strict mappers with field validation, URL domain validation (Kemenkes, BPOM, WHO, MedlinePlus), and repository client**
- [ ] **Step 4: Run tests to verify they pass**
- [ ] **Step 5: Commit changes (`feat(chat): implement data mappers and chat repository with contract validation`)**

---

### Task 3: Native Web Speech API Services & Text Helpers

**Files:**
- Create: `web/src/presentation/chat/speech-recognition.ts`
- Create: `web/src/presentation/chat/speech-synthesis.ts`
- Test: `web/tests/unit/chat/speech-services.test.ts`

**Interfaces:**
- Produces:
  - `isSpeechRecognitionSupported(): boolean`
  - `createSpeechRecognizer(callbacks: { onResult: (text: string) => void; onError: (err: string) => void; onEnd: () => void }): { start(): void; stop(): void; abort(): void }`
  - `isSpeechSynthesisSupported(): boolean`
  - `speakText(text: string, options?: { onEnd?: () => void; onError?: () => void }): { cancel(): void }`
  - `plainTextForSpeech(markdown: string): string`
  - `plainTextForCopy(markdown: string): string`

- [ ] **Step 1: Write failing tests for speech markdown stripper, plainTextForCopy, and feature detection fallbacks**
- [ ] **Step 2: Run test to verify failure (`npm run test tests/unit/chat/speech-services.test.ts`)**
- [ ] **Step 3: Implement Web Speech API wrappers and regex text cleaning methods**
- [ ] **Step 4: Run tests to verify they pass**
- [ ] **Step 5: Commit changes (`feat(chat): implement Web Speech STT and TTS services with clean markdown formatting`)**

---

### Task 4: Missing Clinical Icons & Presentational Widgets

**Files:**
- Modify: `web/src/presentation/components/icons.tsx`
- Create: `web/src/presentation/chat/clinical-scope-banner.tsx`
- Create: `web/src/presentation/chat/red-flag-emergency-notice.tsx`
- Create: `web/src/presentation/chat/starter-prompts.tsx`
- Create: `web/src/presentation/chat/clinical-parameters-dialog.tsx`
- Test: `web/tests/unit/chat/chat-components.test.tsx`

**Interfaces:**
- Produces:
  - Icons: `TuneIcon`, `MicIcon`, `StopCircleIcon`, `VolumeUpIcon`, `PhoneInTalkIcon`, `CopyIcon`, `BookmarkOutlineIcon`, `CloudOffIcon`
  - `ClinicalScopeBanner`: renders informational banner regarding medical disclaimer
  - `RedFlagEmergencyNotice`: renders red alert card with 119 dialer button (`tel:119`)
  - `StarterPrompts`: quick prompt action chips that fill the composer
  - `ClinicalParametersDialog`: bottom sheet / modal for Pain Scale (0-10 slider) and Duration (days +/- buttons)

- [ ] **Step 1: Write failing tests for banners, emergency notices, starter prompts, and parameter dialog**
- [ ] **Step 2: Run test to verify failure (`npm run test tests/unit/chat/chat-components.test.tsx`)**
- [ ] **Step 3: Implement icons and presentational widgets matching Flutter design tokens and accessibility semantics**
- [ ] **Step 4: Run tests to verify they pass**
- [ ] **Step 5: Commit changes (`feat(chat): implement chat icons, emergency banner, starter prompts, and parameters dialog`)**

---

### Task 5: Chat Message Bubble & 1-Tap Medication Reminder Suggestion

**Files:**
- Create: `web/src/presentation/chat/reminder-suggestion-dialog.tsx`
- Create: `web/src/presentation/chat/chat-message-bubble.tsx`
- Modify: `web/tests/unit/chat/chat-components.test.tsx`

**Interfaces:**
- Consumes: `ChatMessage`, `ClinicalMarkdownText`, `FrostedGlassCard`, `speakText`, `plainTextForCopy`
- Produces:
  - `ReminderSuggestionDialog`: modal to confirm title, schedule time, and persist local reminder
  - `ChatMessageBubble`: renders User bubble or AI bubble with triage code badge, markdown formatting, citations pills, copy button, TTS speak button, and "Jadwalkan Pengingat" button when medication hints are detected

- [ ] **Step 1: Write failing tests for chat message bubble rendering (urgency badges, citations, TTS button state, reminder suggestion trigger)**
- [ ] **Step 2: Run test to verify failure (`npm run test tests/unit/chat/chat-components.test.tsx`)**
- [ ] **Step 3: Implement message bubble and reminder suggestion modal with 1:1 mobile visual parity**
- [ ] **Step 4: Run tests to verify they pass**
- [ ] **Step 5: Commit changes (`feat(chat): implement message bubbles with triage badges, citations, TTS, and reminder suggestion`)**

---

### Task 6: Chat Composer & Master Chat Screen

**Files:**
- Create: `web/src/presentation/chat/chat-composer.tsx`
- Create: `web/src/presentation/chat/chat-screen.tsx`
- Test: `web/tests/unit/chat/chat-screen.test.tsx`

**Interfaces:**
- Consumes: `ChatMessageBubble`, `ChatComposer`, `ConductClinicalChatUseCase`, `SpeechRecognition`, `SpeechSynthesis`
- Produces:
  - `ChatComposer`: Textarea, microphone toggle button with pulsating listening animation, tune parameters button, and send button
  - `ChatScreen`: Full stateful clinical chat view managing message history, loading states, voice input, speech reading, new consultation confirmation dialog, and automatic scroll-to-bottom

- [ ] **Step 1: Write failing tests for composer and screen interactions (typing, sending message, listening, new consultation reset)**
- [ ] **Step 2: Run test to verify failure (`npm run test tests/unit/chat/chat-screen.test.tsx`)**
- [ ] **Step 3: Implement `ChatComposer` and `ChatScreen` matching `mobile/lib/presentation/screens/chat_screen.dart`**
- [ ] **Step 4: Run tests to verify they pass**
- [ ] **Step 5: Commit changes (`feat(chat): implement chat composer and master chat screen component`)**

---

### Task 7: Route Integration & Full Pipeline Verification

**Files:**
- Create: `web/src/app/app/chat/page.tsx`
- Modify: `docs/PROGRESS.md`
- Test: Full verification suite (`npm run verify`, `npm run build`)

**Interfaces:**
- Produces:
  - `/app/chat` route wrapped in `AppShell` with `currentPath="/app/chat"`
  - Updated progress documentation

- [ ] **Step 1: Create `/app/chat/page.tsx` wrapping `ChatScreen` in `AppShell`**
- [ ] **Step 2: Run `npm run verify` (lint, tsc, vitest, check-architecture)**
- [ ] **Step 3: Run `npm run build` to verify clean SSR prerendering for `/app/chat`**
- [ ] **Step 4: Update `docs/PROGRESS.md` with completed Plan 6 deliverables**
- [ ] **Step 5: Commit changes and prepare merge to `main` (`feat(web): complete Plan 6 Clinical Chat (/app/chat)`)**

---

### Self-Review Checklist
1. **Spec coverage:** Does this cover clinical chat, KMK 1186 RAG, transparent citations, speech-to-text (STT), text-to-speech (TTS), emergency red-flag 119, clinical parameters, and 1-tap reminders? Yes, all 8 aspects from Irisan 6b are covered.
2. **Placeholder scan:** No "TODO", "TBD", or vague placeholders exist in the task descriptions.
3. **Type consistency:** Domain entity types, repository signatures, and props are consistent across tasks.
4. **Ponytail check:** No external UI or speech libraries are added. All voice interactions utilize standard Web Speech API.
