---
title: MediCore AI HEALTY Backend
emoji: 🏥
colorFrom: blue
colorTo: green
sdk: gradio
sdk_version: 4.44.0
app_file: app.py
pinned: false
---

# MediCore AI - HEALTY Backend API (FastAPI + Gradio)

Backend API Terpadu Layanan Kesehatan Berstandar Nasional Kemenkes RI, BPOM, dan Permenkes No. 24/2022.

## Fitur Utama
1. **Pre-LLM Emergency Triage Gate & Anamnesis RAG** (KMK 1186/2022)
2. **LabScan LOINC Master & Nilai Kritis PIDK Kemenkes**
3. **DermaScan HAM10000 7-Kelas & Grad-CAM Saliency XAI**
4. **WoundScan 8-Tipe Luka, Derajat Luka Bakar, & P3K DOs/DON'Ts**
5. **Radar Faskes OpenStreetMap & Katalog Obat BPOM (FTS & Hybrid RRF)**
6. **Sintesis Lembar SOAP RME Permenkes No. 24/2022 & Surat Rujukan (SHA-256 Stamp)**

## Endpoint Dokumentasi
- Swagger UI: `/docs`
- ReDoc: `/redoc`
- Healthcheck: `/health`
