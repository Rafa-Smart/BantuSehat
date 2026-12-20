# Image backend untuk development lokal (docker compose). Image produksi ada di
# deploy/huggingface/Dockerfile. Kode tidak di-COPY: docker-compose.yml me-mount
# ./backend agar perubahan kode langsung dimuat ulang oleh uvicorn --reload.
FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    TESSERACT_LANGUAGES=ind+eng

# OCR laporan lab hasil scan (sama dengan image produksi).
RUN apt-get update && apt-get install -y --no-install-recommends \
        curl poppler-utils tesseract-ocr tesseract-ocr-ind tesseract-ocr-eng \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt /tmp/requirements.txt
RUN pip install -r /tmp/requirements.txt

WORKDIR /srv/backend
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload", "--reload-dir", "app"]
