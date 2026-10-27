# Spec: Standar Baku 100% Clean Architecture & Ponytail Architecture (MediCore AI)
> **Tanggal:** 2026-10-27  
> **Target:** Master Engineering Specification untuk Seluruh Stack (`backend/`, `mobile/`, `web/`)  
> **Referensi Panduan Utama:** `docs/CODING_STANDARDS.md`

---

## 1. Latar Belakang & Tujuan
MediCore AI dikembangkan oleh pengembang solo (SMK) untuk Traspac Competition 2027. Mengingat sistem ini bersifat multi-tier (FastAPI + Supabase + Flutter + React), kekacauan kode (*spaghetti code*) dan ketergantungan paket berlebih (*dependency bloat*) adalah risiko nomor satu yang dapat menggagalkan penyelesaian proyek dalam 68 hari.

Spesifikasi ini menetapkan:
1. **Clean Architecture 100% No Excuse:** Isolasi total aturan bisnis klinis (*Domain*) dari framework, UI, dan database.
2. **Ponytail Architecture:** Arsitektur anti-overengineering (Pure language first < 40 baris, Thin Controllers < 40 baris, Fat UseCases, Single Source of Truth).

---

## 2. Struktur Layer Seragam Lintas Platform

### A. Dependency Rule (Inward Direction)
- `Presentation` ➜ Memanggil ➜ `Application` ➜ Mengatur ➜ `Domain`.
- `Infrastructure / Data` ➜ Mengimplementasikan kontrak antarmuka ➜ `Domain`.
- `Domain` ➜ Tidak bergantung pada layer manapun (*Pure Native Language*).

### B. Pemetaan Per Komponen

| Komponen | Backend (`backend/app/`) | Mobile (`mobile/lib/`) | Web (`web/src/`) |
| :--- | :--- | :--- | :--- |
| **Domain** | `domain/entities/`, `domain/repositories/` (Pure Python Dataclasses & ABC) | `domain/entities/`, `domain/repositories/` (Pure Dart classes & abstract contracts) | `domain/types.ts` (Pure TypeScript Interfaces) |
| **Application** | `application/use_cases/`, `application/dtos/` | N/A (Usecases disatukan di domain/usecases atau notifier) | `application/hooks/`, `application/services/` |
| **Data / Infra** | `infrastructure/database/`, `infrastructure/ai/` | `data/models/`, `data/datasources/`, `data/repositories/` | `data/api_client.ts`, `data/repositories/` |
| **Presentation** | `presentation/api/v1/routers/`, `presentation/schemas/` | `presentation/state/`, `presentation/screens/`, `presentation/widgets/` | `presentation/components/`, `presentation/pages/` |

---

## 3. Disiplin Ponytail (Anti-Overengineering)

1. **Native First (< 40 Baris):**
   - Dilarang menambahkan package jika fungsi dapat diselesaikan dengan standard library bawaan.
   - Contoh: UUID, slugify, tanggal, manipulasi array, hashing.
2. **Thin Controllers:**
   - Maksimal 40 baris per fungsi controller.
   - Dilarang menulis query database / Supabase langsung di controller atau UI component.
3. **Strict Type Safety:**
   - Dilarang memakai `any` di TypeScript atau `dynamic` tanpa validasi di Dart.

---

## 4. Rencana Implementasi & Transisi
Setelah spec ini disetujui, alur pengerjaan teknis berikutnya akan dipandu oleh skill `writing-plans` untuk menyusun rencana pengerjaan task demi task secara bertahap mulai dari Fase 01 (Verifikasi & Inisialisasi Database).
