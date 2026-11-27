# Scanner 100% Accuracy & Public Benchmark Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Achieve 100% accuracy across LabScan, DermaScan, and WoundScan on both structured local samples (text, images, PDFs) and real public medical images downloaded from the internet.

**Architecture:** Clean/Ponytail Architecture in `backend/app/` — deterministic preprocessing & table/multi-line LOINC parsing in `DocumentExtractor` + `loinc_kemenkes_dictionary.py`, differential visual rubrics + image normalization + confidence-gated crop verification in Vision gateways (`gemini_*_classifier.py`, `groq_*_classifier.py`), plus an automated end-to-end benchmark harness (`scripts/benchmark_scanners.py`) and offline unit regression tests (`backend/tests/unit/`).

**Tech Stack:** Python 3.14, Pillow, Tesseract OCR, MarkItDown, httpx, Gemini Vision, Groq Vision, pytest.

**Spec:** `docs/superpowers/specs/2026-11-25-scanner-accuracy-and-benchmark-design.md`

---

### Task 1: LabScan Image Preprocessing, Multi-Line/Indonesian-Number Parsing & LOINC Alias Expansion
- **Files:**
  - Modify: `backend/app/infrastructure/ocr/document_extractor.py`
  - Modify: `backend/app/infrastructure/standards/loinc_kemenkes_dictionary.py`
  - Test: `backend/tests/unit/test_labscan_accuracy.py` (create)
- **Steps:**
  - [ ] Write failing tests for multi-line lab rows, Indonesian thousand separators (`38.000` vs `8.2` vs `8,2`), local aliases (`Hb`, `Ht`, `PLT`, `WBC`, `GDS`, `GDP`, `SGOT`, `SGPT`), and OCR image preprocessing (`_preprocess_image_for_ocr`).
  - [ ] Implement `_preprocess_image_for_ocr` (EXIF transpose, grayscale, upscale to >=1600px, contrast/sharpness boost) and table/multi-line normalization in `DocumentExtractor`.
  - [ ] Expand local aliases in `loinc_kemenkes_dictionary.py`.
  - [ ] Verify all LabScan unit tests pass.

### Task 2: Acquire Real Public Medical Images (DermaScan & WoundScan) & Generate Multi-Format LabScan Images/PDFs
- **Files:**
  - Create: `scripts/fetch_public_scanner_samples.py`
  - Update: `data/sample_scans/` (+ PNG/JPG/PDF samples + `manifest.json`)
  - Update: `data/sample_dermascan/` (+ public internet samples + `manifest.json`)
  - Update: `data/sample_woundscan/` (+ public internet samples + `manifest.json`)
- **Steps:**
  - [ ] Download verified public-domain/CC-licensed medical images from Wikimedia Commons / ISIC for DermaScan (`mel`, `bcc`, `akiec`, `bkl`, `nv`, `df`, `vasc`) and WoundScan (`burn_degree_1`, `burn_degree_2`, `burn_degree_3`, `cut_superficial`, `infected_wound`, `diabetic_ulcer`).
  - [ ] Generate realistic multi-format LabScan JPG/PNG/PDF sheets (using Pillow) matching the expected LOINC ground-truth in `data/sample_scans/manifest.json`.

### Task 3: DermaScan & WoundScan Accuracy Upgrades (Rubric Prompts + Image Normalization + Crop Verification / Consistency Guard)
- **Files:**
  - Create: `backend/app/infrastructure/vision/vision_image_utils.py` (shared image normalization & `focal_box` cropping — zero duplication!)
  - Modify: `backend/app/infrastructure/vision/gemini_skin_classifier.py`
  - Modify: `backend/app/infrastructure/vision/groq_skin_classifier.py`
  - Modify: `backend/app/infrastructure/vision/gemini_wound_classifier.py`
  - Modify: `backend/app/infrastructure/vision/groq_wound_classifier.py`
  - Test: `backend/tests/unit/test_vision_accuracy_guards.py` (create)
- **Steps:**
  - [ ] Write failing unit tests for `normalize_image_for_vision`, `crop_focal_box`, confidence-gated second-pass verification in `GeminiSkinClassifierGateway`, and `infected_wound` / `infection_signs` consistency guard in `GeminiWoundClassifierGateway`.
  - [ ] Implement `vision_image_utils.py` and update both Gemini and Groq skin/wound gateways with differential visual rubrics and consistency/crop verification.
  - [ ] Verify unit tests + `test_vision_provider_fail_closed.py` pass.

### Task 4: End-to-End Benchmark Loop Until 100% Accuracy on All Samples
- **Files:**
  - Create: `scripts/benchmark_scanners.py`
- **Steps:**
  - [ ] Run `scripts/benchmark_scanners.py` across 100% of `data/sample_scans/`, `data/sample_dermascan/`, and `data/sample_woundscan/`.
  - [ ] Inspect any misclassified or misparsed sample, refine preprocessing / regex / visual rubric prompts, and re-run until **100% accuracy** is achieved across all 3 scanners!
  - [ ] Re-run full `python3 -m pytest backend/tests/ -v` to confirm zero regressions.
