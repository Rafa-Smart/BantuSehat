.PHONY: help setup seed test verify erd lint

help:
	@echo "BantuSehat (HEALTY) — Perintah Cepat"
	@echo "  make setup   - Pasang dependensi backend (.venv), web (npm), dan mobile (flutter)"
	@echo "  make test    - Jalankan seluruh tes arsitektur, tipe, dan unit test"
	@echo "  make erd     - Perbarui docs/database/ERD.md dari skema SQL"
	@echo "  make verify  - Verifikasi ERD, konsistensi dokumentasi, dan seluruh tes"

setup:
	bash scripts/bootstrap.sh

erd:
	.venv/bin/python scripts/generate_erd.py

test:
	PYTHONPATH=.:backend .venv/bin/python -m pytest backend/tests/ -q
	cd web && node scripts/check-architecture.mjs && npx tsc --noEmit
	cd mobile && flutter analyze && flutter test

verify:
	.venv/bin/python scripts/generate_erd.py --check
	.venv/bin/python scripts/verify_docs.py
	$(MAKE) test
