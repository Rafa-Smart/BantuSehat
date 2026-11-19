FROM python:3.11-slim

# Set environment
ENV PYTHONUNBUFFERED=1 \
    DEBIAN_FRONTEND=noninteractive \
    ENVIRONMENT=production \
    BACKEND_HOST=0.0.0.0 \
    BACKEND_PORT=7860

# Install PDF/OCR tools used by uploaded scanned laboratory reports.
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    poppler-utils \
    tesseract-ocr \
    tesseract-ocr-ind \
    tesseract-ocr-eng \
    && rm -rf /var/lib/apt/lists/*

# Hugging Face Spaces runs with user ID 1000
RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user \
    PATH=/home/user/.local/bin:$PATH \
    TESSERACT_LANGUAGES=ind+eng

WORKDIR $HOME/app

# Install Python dependencies
COPY --chown=user:user requirements.txt .
RUN pip install --no-cache-dir --user -r requirements.txt

# Copy backend app source code
COPY --chown=user:user app ./app
COPY --chown=user:user run.py .

# Hugging Face default container port
EXPOSE 7860

# Run the single hosted entrypoint. It mounts the FastAPI routes under the
# Gradio Space UI and sets production-safe inference behavior.
CMD ["uvicorn", "run:app", "--host", "0.0.0.0", "--port", "7860"]
