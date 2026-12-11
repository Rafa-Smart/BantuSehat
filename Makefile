.PHONY: help setup seed test verify erd lint dev-web dev-backend check

help:
	@echo ""
	@echo "BantuSehat (HEALTY) — Perintah Cepat"
	@echo ""
	@echo "  Setup & Verifikasi"
	@echo "    make setup        Pasang dependensi backend (.venv), web (npm), mobile (flutter)"
	@echo "    make check        Ping HF Space + Supabase, verifikasi koneksi live"
	@echo ""
	@echo "  Development"
	@echo "    make dev-web      Jalankan Next.js dev server di http://localhost:3000"
	@echo "    make dev-backend  Jalankan FastAPI lokal di http://localhost:8000"
	@echo ""
	@echo "  Pengujian & Kualitas"
	@echo "    make test         Jalankan semua tes (backend + web + mobile)"
	@echo "    make lint         Ruff (backend) + ESLint (web) + flutter analyze (mobile)"
	@echo "    make verify       ERD check + docs verify + make test"
	@echo ""
	@echo "  Data & Utilities"
	@echo "    make seed         Jalankan seed database (skrining, knowledge, obat, faskes)"
	@echo "    make erd          Perbarui docs/database/ERD.md dari skema SQL"
	@echo ""
	@echo "  Lihat juga: ./bantusehat help  (CLI interaktif dengan output berwarna)"
	@echo ""

setup:
	bash scripts/bootstrap.sh

erd:
	.venv/bin/python scripts/generate_erd.py

dev-web:
	cd web && npm run dev

dev-backend:
	PYTHONPATH=.:backend .venv/bin/uvicorn backend.app.main:app --reload --port 8000

check:
	.venv/bin/python scripts/verify_connections.py

test:
	PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/ -q --tb=short
	cd web && node scripts/check-architecture.mjs && npx tsc --noEmit && npx vitest run
	cd mobile && flutter analyze && flutter test

lint:
	.venv/bin/ruff check backend/app/
	cd web && npm run lint
	cd mobile && flutter analyze

seed:
	PYTHONPATH=.:backend .venv/bin/python scripts/sync_screening_to_supabase.py
	PYTHONPATH=.:backend .venv/bin/python scripts/seed_medical_knowledge.py
	PYTHONPATH=.:backend .venv/bin/python scripts/seed_medicines.py
	PYTHONPATH=.:backend .venv/bin/python scripts/seed_lab_guidelines.py
	PYTHONPATH=.:backend .venv/bin/python scripts/seed_healthcare_facilities.py

verify:
	.venv/bin/python scripts/generate_erd.py --check
	.venv/bin/python scripts/verify_docs.py
	$(MAKE) test
