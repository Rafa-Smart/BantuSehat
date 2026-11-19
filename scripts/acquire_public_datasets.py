"""
HEALTY — Skrip Akuisisi dan Staging Dataset Publik
Reproducible, aman, idempotent, dan fail-closed.

Fitur:
1. Allowlist domain sumber resmi (mencegah akses ke domain liar).
2. Batas ukuran unduhan (max bytes) dan batas waktu (timeout).
3. Hashing integritas SHA-256 untuk setiap berkas yang diunduh.
4. Pemisahan ketat penyimpanan staging per tipe data:
   - rag_staging (korpus RAG kandidat; default 'unreviewed')
   - evaluation_assets (benchmark evaluasi model OCR LabScan)
   - vision_research_staging (dataset citra lesi kulit smartphone & ISIC)
   - terminology_staging (audit rilis LOINC & KFA)
   - medicine_catalog_staging (spesifikasi integrasi BPOM, PIONAS, & openFDA)
   - facility_staging (spesifikasi integrasi SATUSEHAT MSI)
5. Mode --dry-run untuk memverifikasi endpoint dan metadata tanpa mengunduh data penuh.
6. Laporan hasil eksekusi lengkap (ukuran, checksum, record count, status review).
"""

import argparse
import csv
import hashlib
import html
from html.parser import HTMLParser
import json
import os
import posixpath
import sys
import tarfile
import tempfile
import stat
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
import zipfile
from datetime import datetime, timezone
from pathlib import Path

# Allowlist domain yang diizinkan untuk diunduh
ALLOWED_DOMAINS = {
    "github.com",
    "raw.githubusercontent.com",
    "codeload.github.com",
    "api.github.com",
    "release-assets.githubusercontent.com",
    "objects.githubusercontent.com",
    "data.mendeley.com",
    "jdih.kemkes.go.id",
    "satudata.pom.go.id",
    "satusehat.kemkes.go.id",
    "loinc.org",
    "medlineplus.gov",
    "connect.medlineplus.gov",
    "api.fda.gov",
    "api.isic-archive.com",
    "isic-archive.s3.us-east-1.amazonaws.com",
    "pionas.pom.go.id",
}

USER_AGENT = "HEALTY-DataAcquisition/1.0 (Health AI Research; Safe Staging Pipeline)"
MAX_ARCHIVE_MEMBERS = 25_000
MAX_ARCHIVE_UNCOMPRESSED_BYTES = 1_000_000_000


def compute_sha256(data: bytes) -> str:
    """Menghitung SHA-256 dari bytes."""
    return hashlib.sha256(data).hexdigest()


def compute_file_sha256(file_path: Path) -> str:
    """Menghitung SHA-256 dari file di disk."""
    hasher = hashlib.sha256()
    with open(file_path, "rb") as f:
        while chunk := f.read(65536):
            hasher.update(chunk)
    return hasher.hexdigest()


def write_bytes_atomic(file_path: Path, payload: bytes) -> None:
    """Write a complete file before replacing the prior artifact."""
    file_path.parent.mkdir(parents=True, exist_ok=True)
    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile(dir=file_path.parent, delete=False) as handle:
            temporary_path = Path(handle.name)
            handle.write(payload)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(temporary_path, file_path)
    finally:
        if temporary_path and temporary_path.exists():
            temporary_path.unlink()


def write_text_atomic(file_path: Path, payload: str) -> None:
    write_bytes_atomic(file_path, payload.encode("utf-8"))


def write_json_atomic(file_path: Path, payload: dict) -> None:
    write_text_atomic(file_path, json.dumps(payload, ensure_ascii=False, indent=2) + "\n")


def write_jsonl_atomic(file_path: Path, rows: list[dict]) -> None:
    text = "".join(json.dumps(row, ensure_ascii=False) + "\n" for row in rows)
    write_text_atomic(file_path, text)


def validate_url_against_allowlist(url: str) -> None:
    """Memastikan URL valid HTTPS dan berada dalam allowlist domain resmi."""
    parsed = urllib.parse.urlparse(url)
    try:
        port = parsed.port
    except ValueError as exc:
        raise ValueError("Port URL tidak valid.") from exc
    if (
        parsed.scheme != "https" or not parsed.hostname
        or parsed.username is not None or parsed.password is not None
        or port not in (None, 443) or parsed.fragment
    ):
        raise ValueError("URL harus HTTPS yang valid tanpa kredensial, port nonstandar, atau fragment.")
    host = parsed.hostname.lower().rstrip(".")
    if not any(host == d or host.endswith("." + d) for d in ALLOWED_DOMAINS):
        raise ValueError(f"Domain '{host}' tidak terdaftar dalam ALLOWED_DOMAINS.")


class AllowlistedRedirectHandler(urllib.request.HTTPRedirectHandler):
    """Reject redirects that leave the reviewed source-domain allowlist."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        validate_url_against_allowlist(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download_bytes(url: str, max_bytes: int = 150 * 1024 * 1024, timeout: int = 60) -> bytes:
    """Mengunduh bytes dengan batas ukuran dan timeout."""
    if max_bytes < 1 or timeout < 1:
        raise ValueError("Batas unduhan dan timeout harus lebih besar dari nol.")
    validate_url_against_allowlist(url)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    opener = urllib.request.build_opener(AllowlistedRedirectHandler())
    with opener.open(req, timeout=timeout) as resp:
        validate_url_against_allowlist(resp.geturl())
        content_length = resp.headers.get("Content-Length")
        if content_length:
            try:
                declared_size = int(content_length)
            except ValueError as exc:
                raise ValueError("Header Content-Length tidak valid.") from exc
            if declared_size > max_bytes:
                raise ValueError(f"Ukuran konten ({declared_size} bytes) melebihi batas {max_bytes} bytes.")
        data = resp.read(max_bytes + 1)
        if len(data) > max_bytes:
            raise ValueError(f"Unduhan melebihi batas maksimum {max_bytes} bytes.")
        return data


class _PlainTextHTMLParser(HTMLParser):
    """Turn publisher HTML summaries into inert text for staging/search."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_data(self, data):
        clean = " ".join(data.split())
        if clean:
            self.parts.append(clean)


def html_to_plain_text(value: str) -> str:
    parser = _PlainTextHTMLParser()
    parser.feed(value or "")
    parser.close()
    return html.unescape(" ".join(parser.parts))


def parse_medquad_archive(archive_path: Path, *, max_uncompressed_bytes=MAX_ARCHIVE_UNCOMPRESSED_BYTES):
    """Parse answered MedQuAD pairs while retaining each document's provenance."""
    rows = []
    topic_counts = {}
    total_pairs = 0
    empty_answers = 0
    missing_source_urls = 0
    parsed_files = 0
    parse_errors = []

    with tarfile.open(archive_path, "r:gz") as archive:
        members = archive.getmembers()
        if len(members) > MAX_ARCHIVE_MEMBERS:
            raise ValueError("Arsip MedQuAD melebihi batas jumlah file yang diizinkan.")
        total_size = sum(member.size for member in members if member.isfile())
        if total_size > max_uncompressed_bytes:
            raise ValueError("Ukuran hasil ekstraksi MedQuAD melebihi batas aman.")
        for member in members:
            if not member.isfile() or not member.name.endswith(".xml"):
                continue
            stream = archive.extractfile(member)
            if stream is None:
                parse_errors.append(member.name)
                continue
            try:
                root = ET.parse(stream).getroot()
            except ET.ParseError:
                parse_errors.append(member.name)
                continue
            parsed_files += 1
            document_url = root.get("url") or ""
            if not document_url:
                missing_source_urls += 1
            document_source = root.get("source") or "unknown"
            focus = root.findtext("Focus") or ""
            for pair in root.findall(".//QAPair"):
                question_node = pair.find("Question")
                answer_node = pair.find("Answer")
                if question_node is None or answer_node is None:
                    continue
                total_pairs += 1
                question = " ".join("".join(question_node.itertext()).split())
                answer = " ".join("".join(answer_node.itertext()).split())
                if not question or not answer:
                    empty_answers += 1
                    continue
                question_type = question_node.get("qtype") or "general"
                topic_counts[question_type] = topic_counts.get(question_type, 0) + 1
                rows.append({
                    "source_id": "medquad",
                    "dataset_license": "CC-BY-4.0",
                    "source_organization": document_source,
                    "source_url": document_url,
                    "origin_file": member.name,
                    "document_id": root.get("id"),
                    "question_id": question_node.get("qid"),
                    "focus_condition": focus,
                    "question_type": question_type,
                    "question": question,
                    "answer": answer,
                    "locale": "en-US",
                    "clinical_review_status": "unreviewed",
                    "intended_use": "retrieval_evaluation_and_staging_only"
                })

    return rows, {
        "xml_files_parsed": parsed_files,
        "xml_parse_error_files": parse_errors,
        "total_qa_pairs": total_pairs,
        "records_with_answer": len(rows),
        "skipped_empty_question_or_answer": empty_answers,
        "documents_missing_source_url": missing_source_urls,
        "topic_distribution": topic_counts,
    }


class DataAcquisitionRunner:
    def __init__(self, root_dir: Path, staging_dir: Path, dry_run: bool = False, max_bytes: int = 150 * 1024 * 1024, timeout: int = 60):
        self.root_dir = root_dir
        self.staging_dir = staging_dir
        self.dry_run = dry_run
        self.max_bytes = max_bytes
        self.timeout = timeout
        self.results = {}

    def ensure_directories(self):
        """Membuat struktur direktori staging."""
        dirs = [
            self.staging_dir / "manifests",
            self.staging_dir / "rag_staging" / "medquad" / "raw",
            self.staging_dir / "rag_staging" / "medlineplus",
            self.staging_dir / "rag_staging" / "kemenkes_pnpk",
            self.staging_dir / "evaluation_assets" / "clinocr_bench",
            self.staging_dir / "vision_research_staging" / "pad_ufes_20",
            self.staging_dir / "vision_research_staging" / "isic_archive",
            self.staging_dir / "terminology_staging" / "loinc",
            self.staging_dir / "terminology_staging" / "satusehat_kfa",
            self.staging_dir / "medicine_catalog_staging" / "bpom",
            self.staging_dir / "medicine_catalog_staging" / "openfda",
            self.staging_dir / "medicine_catalog_staging" / "pionas",
            self.staging_dir / "facility_staging" / "satusehat_msi",
        ]
        if not self.dry_run:
            for d in dirs:
                d.mkdir(parents=True, exist_ok=True)

    def process_medquad(self) -> dict:
        """Mengunduh dan men-stage MedQuAD QA dataset (NIH/NLM)."""
        source_id = "medquad"
        source_url = "https://codeload.github.com/abachaa/MedQuAD/tar.gz/refs/heads/master"
        repo_url = "https://github.com/abachaa/MedQuAD"
        target_dir = self.staging_dir / "rag_staging" / "medquad"

        print(f"\n📦 [1/8] Memproses MedQuAD (korpus QA kesehatan berlisensi CC BY)...")
        if self.dry_run:
            print("   [DRY-RUN] Validasi URL: " + source_url)
            validate_url_against_allowlist(source_url)
            return {
                "source_id": source_id,
                "status": "dry_run_verified",
                "source_url": repo_url,
                "license": "CC-BY-4.0",
                "target": "rag_staging/medquad",
                "notes": "URL valid; dry-run tidak mengunduh data mentah."
            }

        tar_path = target_dir / "raw" / "medquad_master.tar.gz"
        staging_jsonl = target_dir / "medquad_staging.jsonl"

        if not tar_path.exists():
            print(f"   ⬇️ Mengunduh arsip MedQuAD (~7.3 MB)...")
            archive_bytes = download_bytes(source_url, max_bytes=self.max_bytes, timeout=self.timeout)
            write_bytes_atomic(tar_path, archive_bytes)
            print(f"   ✅ Arsip tersimpan: {len(archive_bytes):,} bytes (SHA256: {compute_sha256(archive_bytes)[:16]}...)")
        else:
            print(f"   ℹ️ Arsip lokal sudah ada: {tar_path.stat().st_size:,} bytes")

        archive_sha256 = compute_file_sha256(tar_path)

        print("   🔍 Mengekstrak dan mem-parsing pasangan tanya-jawab XML...")
        parsed_records, parse_stats = parse_medquad_archive(tar_path)
        if parse_stats["xml_parse_error_files"]:
            raise ValueError(
                f"MedQuAD gagal mem-parse {len(parse_stats['xml_parse_error_files'])} file XML; "
                "staging dihentikan agar data tidak diam-diam terpotong."
            )
        write_jsonl_atomic(staging_jsonl, parsed_records)

        jsonl_sha256 = compute_file_sha256(staging_jsonl)
        provenance = {
            "source_id": source_id,
            "source_name": "MedQuAD (NIH/NLM Medical Question Answering Dataset)",
            "source_url": repo_url,
            "archive_url": source_url,
            "archive_sha256": archive_sha256,
            "archive_size_bytes": tar_path.stat().st_size,
            "staged_file": str(staging_jsonl.relative_to(self.root_dir)),
            "staged_file_sha256": jsonl_sha256,
            **parse_stats,
            "record_count": len(parsed_records),
            "upstream_readme_reported_qa_pairs": 47457,
            "archive_observed_qa_pairs": parse_stats["total_qa_pairs"],
            "readme_archive_count_difference": 47457 - parse_stats["total_qa_pairs"],
            "license": "CC-BY-4.0 dataset; preserve dataset citation and per-document source attribution",
            "locale": "en-US",
            "import_target": "rag_staging",
            "status": "answered_subset_staged_unreviewed",
            "clinical_review_status": "unreviewed",
            "safety_restrictions": [
                "Bukan pedoman resmi Indonesia.",
                "Hanya untuk evaluasi retrieval dan staging terpisah.",
                "Dilarang digunakan sebagai jawaban klinis aktif tanpa penelaahan klinisi."
            ],
            "staged_at": datetime.now(timezone.utc).isoformat()
        }
        write_json_atomic(target_dir / "provenance.json", provenance)
        print(
            f"   ✅ {len(parsed_records):,} QA berjawaban di-stage dari "
            f"{parse_stats['total_qa_pairs']:,} pasangan; "
            f"{parse_stats['skipped_empty_question_or_answer']:,} tanpa isi jawaban dilewati."
        )

        return provenance

    def process_medlineplus_connect(self) -> dict:
        """Mengambil ringkasan edukasi pasien resmi via MedlinePlus Connect API (NIH)."""
        source_id = "medlineplus_connect"
        target_dir = self.staging_dir / "rag_staging" / "medlineplus"
        print(f"\n📦 [2/8] Memproses MedlinePlus Connect API (NIH/NLM ICD-10 & LOINC Summaries)...")

        conditions = [
            ("A90", "Dengue Fever"),
            ("A09", "Gastroenteritis"),
            ("I10", "Essential Hypertension"),
            ("E11", "Type 2 Diabetes Mellitus"),
            ("J00", "Acute Nasopharyngitis (Common Cold)"),
            ("J06", "Acute Upper Respiratory Infection"),
            ("K29", "Gastritis"),
            ("J45", "Asthma"),
        ]

        if self.dry_run:
            print("   [DRY-RUN] Validasi endpoint MedlinePlus Connect...")
            validate_url_against_allowlist("https://connect.medlineplus.gov/service")
            return {
                "source_id": source_id,
                "status": "dry_run_verified",
                "conditions_checked": len(conditions),
                "license": "NLM Open Access Guidance"
            }

        staging_jsonl = target_dir / "medlineplus_connect_staging.jsonl"
        records = []
        failures = []

        for code, label in conditions:
            url = f"https://connect.medlineplus.gov/service?mainSearchCriteria.v.cs=2.16.840.1.113883.6.90&mainSearchCriteria.v.c={code}&knowledgeResponseType=application/json"
            try:
                b = download_bytes(url, max_bytes=2 * 1024 * 1024, timeout=self.timeout)
                res = json.loads(b.decode("utf-8"))
                feed = res.get("feed", {})
                entries = feed.get("entry", [])
                for entry in entries:
                    links = entry.get("link", [])
                    if isinstance(links, dict):
                        links = [links]
                    source_link = next(
                        (link.get("href") for link in links if isinstance(link, dict) and link.get("href")),
                        "https://medlineplus.gov/",
                    )
                    validate_url_against_allowlist(source_link)
                    records.append({
                        "source_id": source_id,
                        "icd_10_code": code,
                        "condition_name": label,
                        "title": entry.get("title", {}).get("_value", ""),
                        "summary_text": html_to_plain_text(entry.get("summary", {}).get("_value", "")),
                        "source_url": source_link,
                        "source": "NIH MedlinePlus Connect",
                        "reuse_terms": "Follow MedlinePlus/NLM attribution guidance; verify third-party content terms.",
                        "locale": "en",
                        "clinical_review_status": "unreviewed",
                        "intended_use": "patient_education_staging_only"
                    })
                time.sleep(0.3)
            except Exception as exc:
                failures.append({"code": code, "error_type": type(exc).__name__})
                print(f"   ⚠️ {code} ({label}) gagal diambil ({type(exc).__name__}).")

        if not records:
            raise RuntimeError("MedlinePlus tidak mengembalikan rekaman yang dapat di-stage.")
        write_jsonl_atomic(staging_jsonl, records)

        sha256_hash = compute_file_sha256(staging_jsonl)
        provenance = {
            "source_id": source_id,
            "source_name": "MedlinePlus Connect API (NIH/NLM)",
            "records_count": len(records),
            "query_count": len(conditions),
            "failed_queries": failures,
            "staged_file": str(staging_jsonl.relative_to(self.root_dir)),
            "staged_file_sha256": sha256_hash,
            "reuse_terms": "NLM/MedlinePlus attribution and use guidance; third-party content terms must be honored",
            "import_target": "rag_staging",
            "clinical_review_status": "unreviewed",
            "staged_at": datetime.now(timezone.utc).isoformat()
        }
        provenance["status"] = "partial" if failures else "staged_unreviewed"
        write_json_atomic(target_dir / "provenance.json", provenance)
        print(f"   ✅ MedlinePlus Connect: {len(records)} ringkasan edukasi di-stage; unreviewed.")
        return provenance

    def process_openfda_labels(self) -> dict:
        """Mengambil label peringatan & kontraindikasi resmi dari openFDA Drug Label API."""
        source_id = "openfda_labels"
        target_dir = self.staging_dir / "medicine_catalog_staging" / "openfda"
        print(f"\n📦 [3/8] Memproses openFDA Drug Label API (Boxed Warnings & Interactions)...")

        drugs = ["acetaminophen", "amoxicillin", "cetirizine", "ibuprofen", "salbutamol", "metformin"]

        if self.dry_run:
            print("   [DRY-RUN] Validasi endpoint openFDA Drug API...")
            validate_url_against_allowlist("https://api.fda.gov/drug/label.json")
            return {
                "source_id": source_id,
                "status": "dry_run_verified",
                "drugs_checked": len(drugs),
                "license": "Review openFDA API terms and record-level third-party notices"
            }

        staging_jsonl = target_dir / "openfda_labels_staging.jsonl"
        records = []
        failures = []

        for generic in drugs:
            query = urllib.parse.urlencode({"search": f'openfda.generic_name:"{generic}"', "limit": "1"})
            url = f"https://api.fda.gov/drug/label.json?{query}"
            try:
                b = download_bytes(url, max_bytes=5 * 1024 * 1024, timeout=self.timeout)
                res = json.loads(b.decode("utf-8"))
                results = res.get("results", [])
                if results:
                    item = results[0]
                    records.append({
                        "source_id": source_id,
                        "generic_name": generic,
                        "source_url": url,
                        "set_id": item.get("id"),
                        "brand_names": item.get("openfda", {}).get("brand_name", []),
                        "purpose": item.get("purpose", []),
                        "warnings": item.get("warnings", []),
                        "boxed_warning": item.get("boxed_warning", []),
                        "contraindications": item.get("contraindications", []),
                        "adverse_reactions": item.get("adverse_reactions", []),
                        "source": "US Food and Drug Administration (openFDA)",
                        "reuse_terms": "Follow openFDA terms and record-level source/copyright notices; not localized to Indonesia.",
                        "review_status": "unreviewed",
                        "intended_use": "non_patient_facing_reference_only",
                        "limitations": [
                            "US label content; does not establish BPOM registration or Indonesian product availability.",
                            "openFDA states some data are not validated for clinical or production use.",
                            "This endpoint does not provide a complete drug-interaction database."
                        ]
                    })
                time.sleep(0.3)
            except Exception as exc:
                failures.append({"generic_name": generic, "error_type": type(exc).__name__})
                print(f"   ⚠️ Label {generic} gagal diambil ({type(exc).__name__}).")

        if not records:
            raise RuntimeError("openFDA tidak mengembalikan label yang dapat di-stage.")
        write_jsonl_atomic(staging_jsonl, records)

        sha256_hash = compute_file_sha256(staging_jsonl)
        provenance = {
            "source_id": source_id,
            "source_name": "openFDA Drug Label API",
            "records_count": len(records),
            "query_count": len(drugs),
            "failed_queries": failures,
            "staged_file": str(staging_jsonl.relative_to(self.root_dir)),
            "staged_file_sha256": sha256_hash,
            "reuse_terms": "Follow current openFDA terms and record-level source notices.",
            "import_target": "medicine_catalog_staging",
            "clinical_review_status": "unreviewed",
            "intended_use": "non_patient_facing_reference_only",
            "status": "partial" if failures else "staged_unreviewed",
            "staged_at": datetime.now(timezone.utc).isoformat()
        }
        (target_dir / "provenance.json").write_text(json.dumps(provenance, indent=2), encoding="utf-8")
        print(f"   ✅ openFDA: {len(records)} label obat berhasil di-stage.")
        return provenance

    def process_isic_archive(self) -> dict:
        """Mengambil metadata sampel citra lesi kulit dari REST API resmi ISIC Archive."""
        source_id = "isic_archive"
        target_dir = self.staging_dir / "vision_research_staging" / "isic_archive"
        print(f"\n📦 [4/8] Memeriksa sampel metadata ISIC (lisensi per gambar)...")

        api_url = "https://api.isic-archive.com/api/v2/images/?limit=25"

        if self.dry_run:
            print("   [DRY-RUN] Validasi endpoint ISIC Archive API: " + api_url)
            validate_url_against_allowlist(api_url)
            return {
                "source_id": source_id,
                "status": "dry_run_verified",
                "source_url": "https://www.isic-archive.com/",
                "license": "CC0 / CC-BY per image collection"
            }

        staging_jsonl = target_dir / "isic_archive_staging.jsonl"
        records = []
        total_archive_images = 0
        eligible_license_tokens = {"CC-0", "CC0", "CC-BY", "CC-BY-4.0", "CC-BY-4.0-INTERNATIONAL"}

        try:
            b = download_bytes(api_url, max_bytes=5 * 1024 * 1024, timeout=self.timeout)
            res = json.loads(b.decode("utf-8"))
            total_archive_images = res.get("count", 0)
            for item in res.get("results", []):
                meta = item.get("metadata", {})
                clinical = meta.get("clinical", {})
                license_name = str(item.get("copyright_license", "")).strip().upper()
                diagnosis = clinical.get("diagnosis")
                image_url = item.get("files", {}).get("full", {}).get("url")
                if license_name not in eligible_license_tokens or not diagnosis or not image_url:
                    continue
                validate_url_against_allowlist(image_url)
                records.append({
                    "isic_id": item.get("isic_id"),
                    "attribution": item.get("attribution", ""),
                    "copyright_license": license_name,
                    "diagnosis": diagnosis,
                    "benign_malignant": clinical.get("benign_malignant"),
                    "anatom_site_general": clinical.get("anatom_site_general"),
                    "image_url": image_url,
                    "source": "ISIC Archive API v2",
                    "import_target": "vision_research_staging",
                    "label_review_status": "source_labeled_not_independently_validated_for_HEALTY",
                    "image_downloaded": False,
                })
        except Exception as exc:
            raise RuntimeError(f"ISIC API gagal diakses ({type(exc).__name__}).") from None

        write_jsonl_atomic(staging_jsonl, records)

        sha256_hash = compute_file_sha256(staging_jsonl) if staging_jsonl.exists() else ""
        provenance = {
            "source_id": source_id,
            "source_name": "ISIC Archive (International Skin Imaging Collaboration)",
            "api_endpoint": api_url,
            "total_archive_images": total_archive_images,
            "sample_records_staged": len(records),
            "eligible_labeled_records_in_first_page": len(records),
            "staged_file": str(staging_jsonl.relative_to(self.root_dir)),
            "staged_file_sha256": sha256_hash,
            "license": "Per image; only CC0 and CC-BY rows with a diagnosis are retained in this metadata sample",
            "import_target": "vision_research_staging",
            "status": "metadata_only_no_eligible_images" if not records else "metadata_only_images_not_downloaded",
            "safety_restrictions": [
                "This API page is only a small metadata sample, not a complete image dataset.",
                "Image files are not downloaded by this process.",
                "DILARANG dimasukkan ke korpus teks RAG medis.",
                "Subset berlisensi CC-BY-NC tidak boleh digunakan untuk fungsi komersial."
            ],
            "staged_at": datetime.now(timezone.utc).isoformat()
        }
        (target_dir / "provenance.json").write_text(json.dumps(provenance, indent=2), encoding="utf-8")
        print(
            f"   ℹ️ ISIC API memiliki {total_archive_images:,} citra, tetapi halaman pertama hanya "
            f"menyediakan {len(records)} metadata yang berlisensi sesuai dan berlabel; gambar belum diunduh."
        )
        return provenance

    def process_clinocr_bench(self) -> dict:
        """Download the full, synthetic ClinOCR benchmark release and extract safely."""
        source_id = "clinocr_bench"
        source_repo = "https://github.com/ClinOCR-Bench/ClinOCR-Bench"
        target_dir = self.staging_dir / "evaluation_assets" / "clinocr_bench"
        release_url = (
            "https://github.com/ClinOCR-Bench/ClinOCR-Bench/releases/download/"
            "v1.0/ClinOCR-Bench-v1.0.zip"
        )

        print(f"\n📦 [5/8] Memproses ClinOCR-Bench (Synthetic Clinical OCR Benchmark)...")
        if self.dry_run:
            print("   [DRY-RUN] Validasi URL: " + release_url)
            validate_url_against_allowlist(release_url)
            return {
                "source_id": source_id,
                "status": "dry_run_verified",
                "source_url": source_repo,
                "license": "MIT",
                "target": "evaluation_assets/clinocr_bench",
                "release_url": release_url,
                "notes": "Sintaks/allowlist URL valid; dry-run tidak menguji konektivitas atau mengunduh file."
            }

        files_to_download = [
            ("LICENSE", "https://raw.githubusercontent.com/ClinOCR-Bench/ClinOCR-Bench/main/LICENSE"),
            ("README.md", "https://raw.githubusercontent.com/ClinOCR-Bench/ClinOCR-Bench/main/README.md"),
            ("index.csv", "https://raw.githubusercontent.com/ClinOCR-Bench/ClinOCR-Bench/main/index.csv"),
            ("oneshot_lookup.csv", "https://raw.githubusercontent.com/ClinOCR-Bench/ClinOCR-Bench/main/oneshot_lookup.csv"),
        ]

        staged_files = {}
        for fname, url in files_to_download:
            dest = target_dir / fname
            if not dest.exists():
                print(f"   ⬇️ Mengunduh {fname}...")
                b = download_bytes(url, max_bytes=self.max_bytes, timeout=self.timeout)
                write_bytes_atomic(dest, b)
            h = compute_file_sha256(dest)
            staged_files[fname] = {
                "size_bytes": dest.stat().st_size,
                "sha256": h,
                "url": url
            }

        license_text = (target_dir / "LICENSE").read_text(encoding="utf-8", errors="replace")
        if "MIT License" not in license_text:
            raise ValueError("File LICENSE yang diunduh tidak mengonfirmasi lisensi MIT.")

        archive_path = target_dir / "ClinOCR-Bench-v1.0.zip"
        if not archive_path.exists():
            print("   ⬇️ Mengunduh arsip lengkap: scans dan ground truth...")
            archive_bytes = download_bytes(release_url, max_bytes=self.max_bytes, timeout=self.timeout)
            if not archive_bytes.startswith(b"PK\x03\x04"):
                raise ValueError("Release ClinOCR-Bench bukan arsip ZIP yang valid.")
            write_bytes_atomic(archive_path, archive_bytes)

        dataset_dir = target_dir / "dataset"
        extracted_files = []
        image_count = 0
        with zipfile.ZipFile(archive_path) as archive:
            members = [info for info in archive.infolist() if not info.is_dir()]
            if len(members) > MAX_ARCHIVE_MEMBERS:
                raise ValueError("Arsip ClinOCR-Bench melebihi batas jumlah file.")
            if sum(info.file_size for info in members) > MAX_ARCHIVE_UNCOMPRESSED_BYTES:
                raise ValueError("Ukuran ekstraksi ClinOCR-Bench melebihi batas aman.")
            bad_member = archive.testzip()
            if bad_member:
                raise ValueError("Arsip ClinOCR-Bench gagal checksum internal.")
            for info in members:
                member_path = Path(*info.filename.replace("\\", "/").split("/"))
                if member_path.is_absolute() or ".." in member_path.parts:
                    raise ValueError("Arsip ClinOCR-Bench berisi path yang tidak aman.")
                mode = info.external_attr >> 16
                if stat.S_ISLNK(mode):
                    raise ValueError("Arsip ClinOCR-Bench berisi symbolic link.")
                dest = dataset_dir / member_path
                try:
                    dest.resolve().relative_to(dataset_dir.resolve())
                except ValueError as exc:
                    raise ValueError("Arsip ClinOCR-Bench mencoba keluar dari direktori staging.") from exc
                if info.file_size > self.max_bytes:
                    raise ValueError(f"File arsip {info.filename} melebihi batas ukuran per file.")
                with archive.open(info) as source:
                    payload = source.read(info.file_size + 1)
                if len(payload) != info.file_size:
                    raise ValueError(f"Ukuran hasil ekstraksi tidak sesuai untuk {info.filename}.")
                expected_digest = compute_sha256(payload)
                if not dest.exists() or compute_file_sha256(dest) != expected_digest:
                    write_bytes_atomic(dest, payload)
                digest = compute_file_sha256(dest)
                extracted_files.append({
                    "path": str(dest.relative_to(target_dir)),
                    "size_bytes": dest.stat().st_size,
                    "sha256": digest,
                })
                if "scans/" in info.filename and Path(info.filename).suffix.lower() in {".png", ".jpg", ".jpeg"}:
                    image_count += 1

        index_records = 0
        index_file = target_dir / "index.csv"
        if index_file.exists():
            with open(index_file, "r", encoding="utf-8", errors="ignore") as f:
                reader = csv.reader(f)
                header = next(reader, None)
                index_records = sum(1 for _ in reader)

        provenance = {
            "source_id": source_id,
            "source_name": "ClinOCR-Bench v1.0",
            "source_url": source_repo,
            "release_url": release_url,
            "archive_size_bytes": archive_path.stat().st_size,
            "archive_sha256": compute_file_sha256(archive_path),
            "extracted_file_count": len(extracted_files),
            "scan_image_count": image_count,
            "extracted_files": extracted_files,
            "license": "MIT License",
            "benchmark_records": index_records,
            "staged_files": staged_files,
            "import_target": "evaluation_assets",
            "clinical_review_status": "unreviewed",
            "staged_at": datetime.now(timezone.utc).isoformat()
        }
        provenance["status"] = "staged_for_ocr_evaluation" if image_count == 384 else "incomplete_release_contents"
        write_json_atomic(target_dir / "provenance.json", provenance)
        print(f"   ✅ Arsip ClinOCR di-stage: {image_count}/384 gambar dan {index_records} indeks.")
        return provenance

    def process_pad_ufes_20(self) -> dict:
        """Mengunduh dan men-stage metadata PAD-UFES-20 (Smartphone Dermatology)."""
        source_id = "pad_ufes_20"
        mendeley_url = "https://data.mendeley.com/datasets/zr7vgbcyr2/1"
        metadata_download_url = "https://data.mendeley.com/public-files/datasets/zr7vgbcyr2/files/fa850265-57da-48f0-ba3e-998b3e44b1f6/file_downloaded"
        target_dir = self.staging_dir / "vision_research_staging" / "pad_ufes_20"

        print(f"\n📦 [6/8] Memproses PAD-UFES-20 (Smartphone Skin Lesion Dataset)...")
        if self.dry_run:
            print("   [DRY-RUN] Validasi URL: " + metadata_download_url)
            validate_url_against_allowlist(metadata_download_url)
            return {
                "source_id": source_id,
                "status": "dry_run_verified",
                "source_url": mendeley_url,
                "license": "CC-BY-4.0",
                "target": "vision_research_staging/pad_ufes_20"
            }

        metadata_file = target_dir / "metadata.csv"
        if not metadata_file.exists():
            print(f"   ⬇️ Mengunduh metadata.csv (~316 KB)...")
            b = download_bytes(metadata_download_url, max_bytes=self.max_bytes, timeout=self.timeout)
            write_bytes_atomic(metadata_file, b)

        metadata_sha256 = compute_file_sha256(metadata_file)
        class_distribution = {}
        total_samples = 0
        biopsied_count = 0
        rows = []

        with open(metadata_file, "r", encoding="utf-8", errors="ignore") as f:
            reader = csv.DictReader(f)
            required_columns = {"patient_id", "lesion_id", "diagnostic", "img_id", "biopsed"}
            if not required_columns.issubset(set(reader.fieldnames or [])):
                raise ValueError("CSV PAD-UFES-20 tidak memiliki kolom yang diharapkan.")
            for row in reader:
                rows.append(row)
                total_samples += 1
                diag = row.get("diagnostic") or "UNKNOWN"
                class_distribution[diag] = class_distribution.get(diag, 0) + 1
                if str(row.get("biopsed", "")).lower() in ("true", "1", "yes"):
                    biopsied_count += 1

        provenance = {
            "source_id": source_id,
            "source_name": "PAD-UFES-20",
            "source_url": mendeley_url,
            "metadata_file": str(metadata_file.relative_to(self.root_dir)),
            "metadata_sha256": metadata_sha256,
            "metadata_rows": total_samples,
            "unique_patient_count": len({row.get("patient_id") for row in rows if row.get("patient_id")}),
            "unique_lesion_count": len({row.get("lesion_id") for row in rows if row.get("lesion_id")}),
            "unique_image_references": len({row.get("img_id") for row in rows if row.get("img_id")}),
            "image_files_downloaded": 0,
            "biopsied_samples": biopsied_count,
            "class_distribution": class_distribution,
            "license": "CC-BY-4.0",
            "import_target": "vision_research_staging",
            "status": "metadata_only_images_not_downloaded",
            "label_review_status": "dataset_labels_not_independently_validated_for_HEALTY",
            "intended_use": "offline_vision_research_and_evaluation_only",
            "limitations": [
                "The staged CSV is metadata only; it does not contain the image corpus.",
                "Brazilian clinical cohort; no performance claim for Indonesian patients.",
                "Do not import patient/lesion rows into the live patient database."
            ],
            "staged_at": datetime.now(timezone.utc).isoformat()
        }
        write_json_atomic(target_dir / "provenance.json", provenance)
        print(
            f"   ℹ️ Metadata PAD-UFES-20: {total_samples:,} baris, "
            f"{provenance['unique_image_references']:,} referensi gambar; gambar belum diunduh."
        )
        return provenance

    def process_kemenkes_pnpk(self) -> dict:
        """Menyiapkan registry staging pedoman resmi Kemenkes (KMK 1186, KMK 1936, PNPK)."""
        source_id = "kemkes_pnpk"
        target_dir = self.staging_dir / "rag_staging" / "kemenkes_pnpk"
        print(f"\n📦 [7/8] Memproses Registri Pedoman Klinis Kemenkes RI (KMK 1186 & PNPK)...")

        registry_entries = [
            {
                "regulation_id": "KMK_1186_2022",
                "title": "KMK No. HK.01.07/MENKES/1186/2022 tentang Panduan Praktik Klinis Dokter di FKTP",
                "jdih_url": "https://jdih.kemkes.go.id/peraturan/detail/kmk-1186-2022-panduan-praktik-klinis-dokter-fktp",
                "status": "amended_by_KMK_1936_2022",
                "reuse_terms": "Check current JDIH/Kemenkes terms for the source document before reproducing text."
            },
            {
                "regulation_id": "KMK_1936_2022",
                "title": "KMK No. HK.01.07/MENKES/1936/2022 tentang Perubahan atas KMK No. HK.01.07/MENKES/1186/2022",
                "jdih_url": "https://jdih.kemkes.go.id/documents/keputusan-menteri-kesehatan-nomor-hk0107menkes19362022",
                "status": "active_amendment",
                "reuse_terms": "Check current JDIH/Kemenkes terms for the source document before reproducing text."
            },
            {
                "regulation_id": "PNPK_TIFOID_2023",
                "title": "Pedoman Nasional Pelayanan Kedokteran Tata Laksana Demam Tifoid Dewasa (2023)",
                "source_url": "https://www.kemkes.go.id/id/category-download/pedoman/2",
                "status": "candidate_document_not_downloaded",
                "reuse_terms": "Check terms on the specific official PNPK document."
            }
        ]

        provenance = {
            "source_id": source_id,
            "source_name": "Pedoman Nasional Pelayanan Kedokteran (PNPK) & KMK Kemenkes RI",
            "regulations": registry_entries,
            "import_target": "rag_staging",
            "status": "registry_only_documents_not_downloaded",
            "clinical_review_status": "unreviewed",
            "staged_at": datetime.now(timezone.utc).isoformat()
        }
        if not self.dry_run:
            (target_dir / "pnpk_registry.json").write_text(json.dumps(provenance, indent=2), encoding="utf-8")
        print(f"   ℹ️ Registri tautan Kemenkes disiapkan ({len(registry_entries)} dokumen); PDF belum diunduh.")
        return provenance

    def process_loinc_spec(self) -> dict:
        """Menyiapkan audit spec terminologi LOINC (Regenstrief Institute)."""
        target_dir = self.staging_dir / "terminology_staging" / "loinc"
        spec = {
            "source_id": "loinc",
            "source_name": "Logical Observation Identifiers Names and Codes (LOINC)",
            "official_portal": "https://loinc.org/get/",
            "license_terms": "https://loinc.org/kb/license/",
            "license_name": "Royalty-free LOINC License (Regenstrief Institute, Inc.)",
            "trademark_notice": "LOINC® is a registered United States trademark of Regenstrief Institute, Inc.",
            "access_mechanism": "Free registered user account download on official portal.",
            "audit_cli_command": "python scripts/audit_loinc_release.py --csv <path_to_LoincTable.csv> --version 2.83",
            "import_target": "terminology_staging",
            "status": "audit_spec_only_release_not_downloaded",
            "clinical_review_status": "unreviewed",
            "limitations": [
                "LOINC tidak menyediakan rentang rujukan lokal Indonesia atau nilai kritis.",
                "Kode dan deskripsi resmi tidak boleh diubah semantiknya.",
                "Pemetaan tes lab Indonesia ke LOINC wajib ditelaah manual."
            ],
            "staged_at": datetime.now(timezone.utc).isoformat()
        }
        if not self.dry_run:
            write_json_atomic(target_dir / "loinc_audit_spec.json", spec)
        return spec

    def process_official_api_blueprints(self) -> dict:
        """Write integration/access notes only; do not synthesize clinical monographs."""
        bpom_spec = {
            "service": "BPOM APP Master Produk Komoditi Obat",
            "portal": "https://satudata.pom.go.id/datasets/364-app---product-master-drug-commodity",
            "data_request_portal": "https://pusdatin.pom.go.id/layanan",
            "auth_type": "Official Request & API Key / Approved Dataset Access",
            "required_fields_contract": [
                "bpom_registration_number (NIE)",
                "generic_name",
                "brand_names",
                "drug_class",
                "registration_expires_at",
                "source_url (cekbpom)",
                "clinical_source_url (pionas/kemkes)",
                "verified_at (<= 90 hari)"
            ],
            "safety_gate": "Produk tanpa izin edar aktif atau tanpa sumber klinis dilarang masuk katalog terverifikasi."
        }
        kfa_spec = {
            "service": "SATUSEHAT Kamus Farmasi dan Alat Kesehatan (KFA)",
            "portal": "https://satusehat.kemkes.go.id/platform/docs/id/master-data/kfa/preliminary/",
            "auth_type": "SATUSEHAT Partner OAuth 2.0 (Client Credentials)",
            "data_contract": [
                "kfa_code",
                "display_name",
                "dosage_form",
                "active_ingredients",
                "medication_type"
            ]
        }
        msi_spec = {
            "service": "SATUSEHAT Master Sarana Index (MSI)",
            "portal": "https://satusehat.kemkes.go.id/platform/docs/id/master-data/master-sarana-index/rest-api-msi/",
            "auth_type": "SATUSEHAT Partner OAuth 2.0 (Client Credentials)",
            "facility_types": ["Puskesmas", "Klinik", "Rumah Sakit", "Apotek", "Laboratorium"],
            "required_fields": [
                "kode_sarana",
                "nama_sarana",
                "jenis_sarana",
                "alamat",
                "lintang",
                "bujur",
                "status_operasional"
            ]
        }
        pionas_spec = {
            "service": "Pusat Informasi Obat Nasional (PIONAS), BPOM RI",
            "portal": "https://pionas.pom.go.id/",
            "status": "manual_source_review_required",
            "access_note": "No structured public bulk/API contract was verified in this run.",
            "reuse_note": "Check page-level copyright, attribution and reuse terms before extracting or redistributing monographs.",
            "use_note": "Do not create drug claims from memory or infer product facts from page titles."
        }

        if not self.dry_run:
            write_json_atomic(self.staging_dir / "medicine_catalog_staging" / "pionas" / "access_spec.json", pionas_spec)
            write_json_atomic(self.staging_dir / "medicine_catalog_staging" / "bpom" / "integration_spec.json", bpom_spec)
            write_json_atomic(self.staging_dir / "terminology_staging" / "satusehat_kfa" / "integration_spec.json", kfa_spec)
            write_json_atomic(self.staging_dir / "facility_staging" / "satusehat_msi" / "integration_spec.json", msi_spec)

        print("   ✅ Catatan akses BPOM/PIONAS/SATUSEHAT tersimpan; tidak ada monografi obat yang dibuat.")
        return {
            "status": "access_specs_only_no_official_catalog_imported",
            "pionas": pionas_spec,
            "bpom": bpom_spec,
            "satusehat_kfa": kfa_spec,
            "satusehat_msi": msi_spec,
        }

    def run_all(self, sources_filter=None) -> dict:
        """Process every selected source independently and report partial failures honestly."""
        source_processors = {
            "medquad": self.process_medquad,
            "medlineplus_connect": self.process_medlineplus_connect,
            "openfda": self.process_openfda_labels,
            "isic_archive": self.process_isic_archive,
            "clinocr_bench": self.process_clinocr_bench,
            "pad_ufes_20": self.process_pad_ufes_20,
            "kemkes_pnpk": self.process_kemenkes_pnpk,
            "loinc": self.process_loinc_spec,
            "official_apis": self.process_official_api_blueprints,
        }
        selected = sources_filter or list(source_processors)
        unknown = sorted(set(selected) - set(source_processors))
        if unknown:
            raise ValueError(f"Sumber tidak dikenal: {', '.join(unknown)}")
        if not self.dry_run:
            self.ensure_directories()

        summary = {
            "executed_at": datetime.now(timezone.utc).isoformat(),
            "dry_run": self.dry_run,
            "scope": "selected_sources_only" if sources_filter else "all_registered_sources",
            "staging_dir": str(self.staging_dir.relative_to(self.root_dir)),
            "sources": {},
        }

        for source_id in selected:
            try:
                result = source_processors[source_id]()
                result.setdefault("source_id", source_id)
                summary["sources"][source_id] = result
            except Exception as exc:
                summary["sources"][source_id] = {
                    "source_id": source_id,
                    "status": "failed",
                    "error_type": type(exc).__name__,
                }
                print(f"   ❌ {source_id} gagal ({type(exc).__name__}); lihat manifest untuk status.")

        source_statuses = [item.get("status", "staged_unreviewed") for item in summary["sources"].values()]
        if self.dry_run:
            summary["status"] = "dry_run_only_url_validation"
        elif any(status == "failed" for status in source_statuses):
            summary["status"] = "partial_failure"
        elif any(status in {"partial", "incomplete_release_contents", "metadata_only_no_eligible_images"} for status in source_statuses):
            summary["status"] = "incomplete"
        else:
            summary["status"] = "staged_unreviewed"

        if not self.dry_run:
            manifest_file = self.staging_dir / "manifests" / "staging_provenance_manifest.json"
            write_json_atomic(manifest_file, summary)
            print(f"\n📋 Manifest status: {summary['status']} — {manifest_file.relative_to(self.root_dir)}")

        return summary


def main():
    parser = argparse.ArgumentParser(description="HEALTY Public Dataset Acquisition & Staging Tool")
    parser.add_argument("--dry-run", action="store_true", help="Periksa allowlist URL saja; tidak menguji koneksi dan tidak menulis file")
    parser.add_argument("--sources", type=str, default="", help="Filter sumber (dipisahkan koma)")
    parser.add_argument("--staging-dir", type=str, default="data/staging", help="Direktori target staging")
    parser.add_argument("--max-bytes", type=int, default=150 * 1024 * 1024, help="Batas ukuran unduhan per file")
    parser.add_argument("--timeout", type=int, default=60, help="Timeout unduhan dalam detik")

    args = parser.parse_args()

    root_dir = Path(__file__).resolve().parents[1]
    requested_staging_dir = Path(args.staging_dir)
    staging_dir = (requested_staging_dir if requested_staging_dir.is_absolute() else root_dir / requested_staging_dir).resolve()
    if staging_dir == root_dir or not staging_dir.is_relative_to(root_dir):
        parser.error("--staging-dir harus berada di dalam folder proyek dan tidak boleh menunjuk ke root proyek.")

    sources = [s.strip() for s in args.sources.split(",") if s.strip()] if args.sources else None

    runner = DataAcquisitionRunner(
        root_dir=root_dir,
        staging_dir=staging_dir,
        dry_run=args.dry_run,
        max_bytes=args.max_bytes,
        timeout=args.timeout
    )

    print("=" * 70)
    print("🏥 HEALTY — AKUISISI & STAGING DATASET PUBLIK")
    print(f"Mode: {'DRY RUN' if args.dry_run else 'LIVE DOWNLOAD & STAGING'}")
    print(f"Staging Directory: {staging_dir}")
    print("=" * 70)

    try:
        summary = runner.run_all(sources_filter=sources)
    except ValueError as exc:
        parser.error(str(exc))

    print("\n" + "=" * 70)
    print(f"STATUS AKUISISI: {summary['status']}")
    print("=" * 70)
    failed_sources = [key for key, value in summary["sources"].items() if value.get("status") == "failed"]
    if failed_sources:
        print("Sumber gagal: " + ", ".join(failed_sources))
        sys.exit(1)


if __name__ == "__main__":
    main()
