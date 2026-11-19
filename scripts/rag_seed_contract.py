"""Shared fail-closed validation for medical knowledge seed imports."""

import hashlib
import math
import os
import sys
from urllib.parse import urlparse

BACKEND_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app.core.supabase_credentials import is_service_key


def compute_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def is_valid_embedding(values) -> bool:
    if not isinstance(values, list) or len(values) != 768:
        return False
    try:
        return all(
            not isinstance(value, bool) and isinstance(value, (int, float))
            and math.isfinite(float(value))
            for value in values
        )
    except (OverflowError, TypeError, ValueError):
        return False


def validate_knowledge_dataset(chunks):
    """Validate metadata, specific official source links, and duplicate chunks."""
    if not isinstance(chunks, list) or not chunks:
        raise ValueError("Dataset RAG kosong atau bukan daftar.")
    hashes = set()
    allowed_domains = ("kemkes.go.id", "pionas.pom.go.id", "who.int", "medlineplus.gov")
    for item in chunks:
        if not isinstance(item, dict):
            raise ValueError("Setiap chunk RAG harus berupa objek.")
        for field in ("disease_name", "topic_category", "content_chunk", "source_title", "source_chapter"):
            if not isinstance(item.get(field), str) or not item[field].strip():
                raise ValueError("Metadata sumber atau isi chunk RAG belum lengkap.")
        if "icd_10_code" not in item or (
            item["icd_10_code"] is not None and not isinstance(item["icd_10_code"], str)
        ):
            raise ValueError("Kode ICD-10 chunk RAG tidak valid.")
        page = item.get("page_number")
        if isinstance(page, bool) or not isinstance(page, int) or page < 1:
            raise ValueError("Nomor halaman sumber RAG tidak valid.")
        if len(item["content_chunk"].strip()) > 12_000:
            raise ValueError("Chunk RAG melebihi batas ukuran yang didukung.")
        source = urlparse(str(item.get("source_url") or ""))
        try:
            port = source.port
        except ValueError as exc:
            raise ValueError("URL sumber RAG tidak valid.") from exc
        host = (source.hostname or "").lower()
        if (
            source.scheme != "https" or source.username is not None or source.password is not None
            or port not in (None, 443) or not source.path.strip("/")
            or not any(host == domain or host.endswith("." + domain) for domain in allowed_domains)
        ):
            raise ValueError("URL sumber RAG harus spesifik dan berasal dari domain yang diizinkan.")
        content_hash = compute_hash(item["content_chunk"])
        if content_hash in hashes:
            raise ValueError("Dataset RAG memuat chunk duplikat.")
        hashes.add(content_hash)


def validate_runtime_credentials(url, service_key, gemini_key):
    try:
        parsed = urlparse((url or "").strip())
        valid_url = (
            parsed.scheme == "https" and bool(parsed.hostname)
            and parsed.hostname.endswith(".supabase.co")
            and parsed.username is None and parsed.password is None
            and parsed.port in (None, 443)
        )
    except ValueError:
        valid_url = False
    if not valid_url or not is_service_key(service_key):
        raise ValueError("Konfigurasi backend Supabase tidak valid.")
    if not isinstance(gemini_key, str) or not gemini_key.strip():
        raise ValueError("GEMINI_API_KEY belum dikonfigurasi.")
