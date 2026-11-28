# Clinical Screening v2 Upgrade & 5 New Primary-Care Modules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade all 9 existing early-detection disease screening modules (`diabetes`, `dengue`, `tbc`, `malaria`, `common_cold`, `diarrhea`, `dyspepsia`, `skin_allergy`, `tension_headache`) to clinically validated v2.0.0 questionnaires (10–12 questions each with branching `show_if`, validated clinical scoring, and comprehensive red-flag rules), add 5 high-prevalence, high-analyzability Indonesian primary-care disease modules (`hypertension`, `uti`, `asthma`, `typhoid`, `anemia`), harden monotonic risk-level evaluation in `ScreeningEngine`, sync Web/Mobile catalogs, and generate Supabase v2 seed migration.

**Architecture:** Single Source of Truth in `backend/app/domain/screening/modules/*.json` (14 JSON modules) consumed by the fat deterministic `ScreeningEngine` service (`backend/app/application/usecases/screening/screening_engine.py`) with zero LLM involvement in risk scoring. Web and Mobile read module metadata dynamically from `/api/v1/screening/modules` with updated icon/category/offline-fallback mappings and zero new dependencies (Ponytail Architecture).

**Tech Stack:** FastAPI / Python 3 (`pytest`), Next.js 16 / React 19 / TypeScript (`vitest`, `eslint`, `tsc`), Flutter / Dart (`flutter analyze`, `flutter test`), Supabase PostgreSQL SQL.

**Spec:** User request (2026-11-28) — Clinical accuracy upgrade across all 9 existing disease screenings + 5 new highest-prevalence analyzable primary-care diseases using Ponytail Architecture.

## Global Constraints

- **Ponytail Architecture:** Zero new dependencies in `backend/requirements.txt`, `web/package.json`, or `mobile/pubspec.yaml`.
- **Single Source of Truth:** All clinical questions, options, `show_if` branches, scoring rules, thresholds, red flags, and outcomes live exclusively in `backend/app/domain/screening/modules/*.json`.
- **Backward Compatibility:** Preserve all existing `question_id` and `option.value` keys in the 9 upgraded modules so existing tests (`backend/tests/test_screening.py`) and saved Supabase patient records remain valid.
- **Clinical Validity & Non-Diagnostic Ethics:** Every module must carry `version: "2.0.0"`, `review_status: "approved_clinical"`, >= 3 accredited clinical sources (WHO, Kemenkes RI / KMK HK.01.07/MENKES/1186/2022, FINDRISC, GINA, ICHD-3, ACSS, Nelwan Score, PERHI, PERDOSKI, PGI), explicit non-diagnostic `disclaimer`, and `emergency` / `high` / `medium` / `low` outcomes.
- **Monotonic Risk Safety:** In `ScreeningEngine.evaluate_screening`, an explicit rule `risk_level` (e.g., `"medium"`) must never downgrade a higher numerical threshold risk level (`final_risk = max(threshold_risk, explicit_risk_level)` by `severity_rank`, with any `red_flag: true` forcing `"emergency"`).

---

## File Map

- Modify: `backend/app/application/usecases/screening/screening_engine.py` — monotonic risk resolution (`max(threshold_risk, explicit_risk_level)`), preserve red-flag emergency override.
- Modify (9 upgraded v2.0.0 modules):
  - `backend/app/domain/screening/modules/diabetes.json` (12 questions, full 8-item FINDRISC + 3P + neuropathy + diabetic foot branching + lab)
  - `backend/app/domain/screening/modules/dengue.json` (11 questions, WHO 2009 warning signs + critical phase + epidemiologic + vulnerable host + shock red flags)
  - `backend/app/domain/screening/modules/tbc.json` (11 questions, WHO W4SS + PNPK TB 2021 + hemoptysis + MDR-TB prior OAT + DM/HIV/smoker comorbidities)
  - `backend/app/domain/screening/modules/malaria.json` (10 questions, WHO 2023 + Kemenkes 2020 + endemic recency `show_if` + paroxysm periodicity + WHO severe malaria red flags)
  - `backend/app/domain/screening/modules/common_cold.json` (10 questions, Modified Centor/McIsaac pharyngitis + EPOS sinusitis + dyspnea red flags + vulnerable host)
  - `backend/app/domain/screening/modules/diarrhea.json` (10 questions, WHO Plan A/B/C dehydration + dysentery/rice-water + duration >=14d + antibiotic exposure)
  - `backend/app/domain/screening/modules/dyspepsia.json` (11 questions, Rome IV + GERD-Q + PGI alarm signs + NSAID/jamu + age >=50 + cardiac differentiation)
  - `backend/app/domain/screening/modules/skin_allergy.json` (10 questions, WAO urticaria/anaphylaxis + wheal >24h vasculitis + SJS/TEN mucocutaneous red flags + secondary infection)
  - `backend/app/domain/screening/modules/tension_headache.json` (10 questions, ICHD-3 TTH vs Migraine vs Medication-Overuse Headache + SNOOP10 red flags)
- Create (5 new v2.0.0 primary-care modules):
  - `backend/app/domain/screening/modules/hypertension.json` (10 questions, PERHI/INA-SH + KMK 1186/2022 + hypertensive urgency vs emergency FAST/chest-pain red flags)
  - `backend/app/domain/screening/modules/uti.json` (10 questions, ACSS cystitis vs pyelonephritis + complicated host pregnancy/male/DM + urosepsis red flags)
  - `backend/app/domain/screening/modules/asthma.json` (10 questions, GINA 2024 4-week symptom control + triggers/atopy + acute life-threatening exacerbation red flags)
  - `backend/app/domain/screening/modules/typhoid.json` (10 questions, Nelwan Score + KMK 1186/2022 + step-ladder fever + GI perforation/hemorrhage/delirium red flags)
  - `backend/app/domain/screening/modules/anemia.json` (10 questions, WHO Anaemia 2024 + Kemenkes TTD + 5L + menstrual/GI blood loss + severe anemia decompensation red flags)
- Modify: `scripts/sync_screening_to_supabase.py` — support optional `--emit-sql` flag to generate idempotent SQL seed `scripts/migration_clinical_screening_v2.sql` for Supabase SQL Editor.
- Create: `scripts/migration_clinical_screening_v2.sql` — generated idempotent SQL upsert for all 14 v2.0.0 modules.
- Modify: `web/src/presentation/screening/components/screening-catalog-view.tsx` — add icon mappings for the 5 new modules and display question count badge.
- Modify: `mobile/lib/presentation/screens/home_screen.dart` — add the 5 new modules to `_allModules` offline fallback/metadata map.
- Modify / Create tests:
  - `backend/tests/test_screening.py` — add monotonic risk test, v2 schema integrity assertions for all 14 modules (>=10 questions, >=4 rules, all 4 outcomes, valid `show_if` references), and clinical scenario tests for all 5 new modules + upgraded red flags.
  - `web/tests/unit/screening/` (verify existing tests pass with new icons/badge).
  - `mobile/test/` (verify existing tests pass with expanded `_allModules`).

---

### Task 1: Harden Monotonic Risk Resolution in `ScreeningEngine`

**Files:**
- Modify: `backend/app/application/usecases/screening/screening_engine.py:279-293`
- Test: `backend/tests/test_screening.py`

**Interfaces:**
- Consumes: `ScreeningEngine.evaluate_screening(module_id: str, answers: Dict[str, Any]) -> Dict[str, Any]`
- Produces: Monotonic `final_risk` where numerical threshold risk cannot be downgraded by a lower-severity explicit rule `risk_level`.

- [ ] **Step 1: Write failing test for monotonic risk resolution**

Add to `backend/tests/test_screening.py`:
```python
def test_screening_engine_explicit_rule_never_downgrades_threshold_risk(tmp_path):
    mod = {
        "id": "monotonic_test",
        "title": "Monotonic Test",
        "category": "Test",
        "icon": "health",
        "version": "2.0.0",
        "review_status": "approved_clinical",
        "sources": ["WHO"],
        "disclaimer": "Test",
        "questions": [
            {
                "id": "q1",
                "text_doctor_style": "Q1",
                "text_plain": "Q1",
                "why_asked": "Test",
                "type": "single",
                "options": [{"value": "yes", "label": "Ya", "points": 12}],
            }
        ],
        "rules": [
            {
                "id": "r_med",
                "when": {"question_id": "q1", "equals": "yes"},
                "risk_level": "medium",
                "points": 0,
                "explanation": "Medium factor",
            }
        ],
        "scoring": {"thresholds": {"low": [0, 4], "medium": [5, 9], "high": [10, 999]}},
        "outcomes": {
            "low": {"title": "L", "message": "L", "next_steps": []},
            "medium": {"title": "M", "message": "M", "next_steps": []},
            "high": {"title": "H", "message": "H", "next_steps": []},
            "emergency": {"title": "E", "message": "E", "next_steps": []},
        },
    }
    (tmp_path / "monotonic_test.json").write_text(__import__("json").dumps(mod), encoding="utf-8")
    engine = ScreeningEngine(modules_dir=tmp_path)
    res = engine.evaluate_screening("monotonic_test", {"q1": "yes"})
    assert res["risk_level"] == "high"
```

- [ ] **Step 2: Run test to verify it fails**
Run: `PYTHONPATH=backend python3 -m pytest backend/tests/test_screening.py -k monotonic -v`
Expected: FAIL (`assert 'medium' == 'high'`).

- [ ] **Step 3: Implement monotonic risk resolution in `screening_engine.py`**
Compute `threshold_risk` from `thresholds` first, then take the higher severity between `threshold_risk` and `explicit_risk_level`, while keeping `red_flags` / `"emergency"` as immediate override.

- [ ] **Step 4: Run test to verify it passes**
Run: `PYTHONPATH=backend python3 -m pytest backend/tests/test_screening.py -v`
Expected: PASS.

---

### Task 2: Upgrade Priority Infectious & Metabolic Modules (`diabetes`, `dengue`, `tbc`, `malaria`) to v2.0.0

**Files:**
- Modify: `backend/app/domain/screening/modules/diabetes.json`
- Modify: `backend/app/domain/screening/modules/dengue.json`
- Modify: `backend/app/domain/screening/modules/tbc.json`
- Modify: `backend/app/domain/screening/modules/malaria.json`

**Interfaces:**
- Produces: 4 v2.0.0 JSON modules with 10–12 validated questions each, preserving all v1 `question_id` and `option.value` keys, plus `show_if` clinical branching, 5–6 combination/red-flag rules, calibrated thresholds, and complete 4-tier outcomes.

- [ ] **Step 1: Upgrade `diabetes.json` to full 8-item FINDRISC + symptoms/neuropathy/diabetic foot branching (12 questions, 5 rules)**
- [ ] **Step 2: Upgrade `dengue.json` to full WHO 2009 warning signs + epidemiologic + vulnerable host + shock red flags (11 questions, 6 rules)**
- [ ] **Step 3: Upgrade `tbc.json` to WHO W4SS + PNPK TB 2021 + hemoptysis + MDR-TB history + DM/HIV/smoker comorbidities (11 questions, 6 rules)**
- [ ] **Step 4: Upgrade `malaria.json` to WHO 2023 + Kemenkes 2020 + endemic recency `show_if` + paroxysm periodicity + WHO severe malaria red flags (10 questions, 6 rules)**
- [ ] **Step 5: Verify existing tests pass**
Run: `PYTHONPATH=backend python3 -m pytest backend/tests/test_screening.py -v`

---

### Task 3: Upgrade Primary Acute & Functional Modules (`common_cold`, `diarrhea`, `dyspepsia`, `skin_allergy`, `tension_headache`) to v2.0.0

**Files:**
- Modify: `backend/app/domain/screening/modules/common_cold.json`
- Modify: `backend/app/domain/screening/modules/diarrhea.json`
- Modify: `backend/app/domain/screening/modules/dyspepsia.json`
- Modify: `backend/app/domain/screening/modules/skin_allergy.json`
- Modify: `backend/app/domain/screening/modules/tension_headache.json`

**Interfaces:**
- Produces: 5 v2.0.0 JSON modules with 10–11 validated questions each, preserving all v1 `question_id` and `option.value` keys, adding Centor/McIsaac, WHO Dehydration A/B/C, Rome IV + GERD-Q + PGI alarm signs, WAO Anaphylaxis + SJS/TEN, and ICHD-3 + SNOOP10 + MOH rules.

- [ ] **Step 1: Upgrade `common_cold.json` (10 questions, 6 rules)**
- [ ] **Step 2: Upgrade `diarrhea.json` (10 questions, 6 rules)**
- [ ] **Step 3: Upgrade `dyspepsia.json` (11 questions, 6 rules)**
- [ ] **Step 4: Upgrade `skin_allergy.json` (10 questions, 6 rules)**
- [ ] **Step 5: Upgrade `tension_headache.json` (10 questions, 6 rules)**

---

### Task 4: Create 5 New Validated Primary-Care Screening Modules (`hypertension`, `uti`, `asthma`, `typhoid`, `anemia`)

**Files:**
- Create: `backend/app/domain/screening/modules/hypertension.json`
- Create: `backend/app/domain/screening/modules/uti.json`
- Create: `backend/app/domain/screening/modules/asthma.json`
- Create: `backend/app/domain/screening/modules/typhoid.json`
- Create: `backend/app/domain/screening/modules/anemia.json`

**Interfaces:**
- Produces: 5 new v2.0.0 JSON modules with 10 validated questions each, `show_if` branching where clinically appropriate, 5–6 combination & emergency red-flag rules, calibrated thresholds, and complete 4-tier outcomes.

- [ ] **Step 1: Create `hypertension.json` (PERHI/INA-SH + KMK 1186/2022, 10 questions, 6 rules)**
- [ ] **Step 2: Create `uti.json` (ACSS Cystitis vs Pyelonephritis + IDSA/IAUI, 10 questions, 6 rules)**
- [ ] **Step 3: Create `asthma.json` (GINA 2024 Symptom Control + PDPI + acute severe asthma red flags, 10 questions, 6 rules)**
- [ ] **Step 4: Create `typhoid.json` (Nelwan Score + KMK 1186/2022 + GI perforation/hemorrhage red flags, 10 questions, 6 rules)**
- [ ] **Step 5: Create `anemia.json` (WHO Anaemia 2024 + Kemenkes TTD + 5L & blood loss + decompensation red flags, 10 questions, 6 rules)**

---

### Task 5: Comprehensive Backend Tests + Supabase Sync & SQL Migration

**Files:**
- Modify: `backend/tests/test_screening.py`
- Modify: `scripts/sync_screening_to_supabase.py`
- Create: `scripts/migration_clinical_screening_v2.sql`

- [ ] **Step 1: Add schema-integrity & clinical scenario tests for all 14 modules in `backend/tests/test_screening.py`**
  - Verify all 14 module IDs are loaded.
  - Verify every module has `version == "2.0.0"`, `review_status == "approved_clinical"`, `>= 10` questions, `>= 5` rules, `>= 3` sources, all 4 outcome tiers (`low`, `medium`, `high`, `emergency`), valid `show_if` question references, and valid `option.value` uniqueness.
  - Verify realistic low-risk, high-risk, and emergency red-flag scenarios for `hypertension`, `uti`, `asthma`, `typhoid`, `anemia`, plus upgraded rules in `diabetes`, `dengue`, `tbc`, `malaria`, `dyspepsia`, `tension_headache`, `skin_allergy`.
- [ ] **Step 2: Run full backend test suite**
  Run: `PYTHONPATH=backend python3 -m pytest backend/tests/ -q --tb=short`
  Expected: All tests pass (0 failures).
- [ ] **Step 3: Update `scripts/sync_screening_to_supabase.py` with `--emit-sql` flag and generate `scripts/migration_clinical_screening_v2.sql`**
  Run: `python3 scripts/sync_screening_to_supabase.py --emit-sql scripts/migration_clinical_screening_v2.sql`

---

### Task 6: Web & Mobile Catalog Parity (Ponytail — Zero New Deps)

**Files:**
- Modify: `web/src/presentation/screening/components/screening-catalog-view.tsx`
- Modify: `mobile/lib/presentation/screens/home_screen.dart`

- [ ] **Step 1: Update `getModuleIcon` and render question-count badge in `screening-catalog-view.tsx`**
  Add icon cases for `hypertension`, `uti`, `asthma`, `typhoid`, `anemia` and display `{mod.questionCount} pertanyaan` on each catalog card when `mod.questionCount > 0`.
- [ ] **Step 2: Add the 5 new priority modules to `_allModules` in `mobile/lib/presentation/screens/home_screen.dart`**
  Add `hypertension`, `uti`, `asthma`, `typhoid`, `anemia` with crisp Indonesian titles, subtitles, `category: 'priority'`, and Material icons.
- [ ] **Step 3: Run full verification across Backend, Web, and Mobile**
  - Backend: `PYTHONPATH=backend python3 -m pytest backend/tests/ -q --tb=short`
  - Web: `npm run tokens:check && npm run lint && npm run typecheck && npx vitest run`
  - Mobile: `flutter analyze && flutter test`
  - Hygiene: `git diff --check`
