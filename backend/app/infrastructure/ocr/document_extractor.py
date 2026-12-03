import os
import re
import shutil
import subprocess
import tempfile
import threading
from typing import List, Optional, Tuple
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.lab_record import LabTestItem, LabValueStatus
from app.domain.repositories.base_document_extractor import BaseDocumentExtractor
from app.infrastructure.standards.loinc_kemenkes_dictionary import (
    find_loinc_entry,
    evaluate_lab_value
)

MAX_EXTRACTED_MARKDOWN_BYTES = 200_000
TESSERACT_TIMEOUT_SECONDS = 30
TESSERACT_LANGUAGE_DEFAULT = "ind+eng"
MAX_OCR_PDF_PAGES = 10
MAX_RENDERED_PDF_PAGE_BYTES = 20 * 1024 * 1024

class DocumentExtractor(BaseDocumentExtractor):
    """
    Ekstraktor dokumen laboratorium darah berbasis Microsoft MarkItDown dan Regex.
    Mengubah berkas PDF/DOCX/XLSX menjadi Markdown tanpa pemborosan token AI,
    serta mem-parsing baris tes darah menjadi entitas LabTestItem berstandar LOINC.
    """

    def __init__(self, markitdown_path: Optional[str] = None):
        # Cari lokasi executable markitdown
        if markitdown_path and os.path.exists(markitdown_path):
            self.markitdown_bin = markitdown_path
        else:
            self.markitdown_bin = (
                shutil.which("markitdown")
                or os.path.expanduser("~/.local/bin/markitdown")
                or "markitdown"
            )

    def convert_document_to_markdown(self, file_path: str) -> str:
        """
        Mengeksekusi CLI Microsoft MarkItDown secara lokal untuk mengonversi
        file dokumen (PDF, Word, Excel) ke teks Markdown terstruktur.
        """
        if not os.path.exists(file_path):
            raise ValueError("Berkas dokumen tidak dapat dibaca.")

        if os.path.splitext(file_path)[1].lower() in {".png", ".jpg", ".jpeg"}:
            return self._extract_image_text(file_path)

        child_env = {
            "PATH": os.environ.get("PATH", ""),
            "LANG": os.environ.get("LANG", "C.UTF-8"),
            "LC_ALL": os.environ.get("LC_ALL", "C.UTF-8"),
        }

        try:
            process = subprocess.Popen(
                [self.markitdown_bin, file_path],
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                env=child_env,
            )
            if process.stdout is None:
                process.kill()
                raise ThirdPartyServiceError("Output ekstraksi dokumen tidak tersedia.")
            output = bytearray()
            output_too_large = threading.Event()

            def collect_bounded_output() -> None:
                while True:
                    chunk = process.stdout.read(64 * 1024)
                    if not chunk:
                        return
                    if len(output) + len(chunk) > MAX_EXTRACTED_MARKDOWN_BYTES:
                        output_too_large.set()
                        process.kill()
                        return
                    output.extend(chunk)

            reader = threading.Thread(target=collect_bounded_output, daemon=True)
            reader.start()
            try:
                return_code = process.wait(timeout=30)
            except subprocess.TimeoutExpired as exc:
                process.kill()
                process.wait()
                reader.join()
                process.stdout.close()
                raise ThirdPartyServiceError("Pemrosesan dokumen melewati batas waktu.") from exc
            reader.join()
            process.stdout.close()
            if output_too_large.is_set():
                raise ValueError("Teks hasil ekstraksi dokumen terlalu besar untuk dianalisis.")
            if return_code != 0:
                if (
                    os.path.splitext(file_path)[1].lower() == ".pdf"
                    and self._has_pdf_signature(file_path)
                ):
                    return self._extract_scanned_pdf_text(file_path, "", child_env)
                raise ValueError("Isi dokumen tidak dapat diekstrak. Periksa file atau unggah salinan yang jelas.")
            extracted = output.decode("utf-8", errors="replace").strip()
            if (
                os.path.splitext(file_path)[1].lower() == ".pdf"
                and (len(extracted) < 120 or self._lab_signal_score(extracted) == 0)
                and self._has_pdf_signature(file_path)
            ):
                return self._extract_scanned_pdf_text(file_path, extracted, child_env)
            return extracted
        except subprocess.TimeoutExpired as exc:
            raise ThirdPartyServiceError("Pemrosesan dokumen melewati batas waktu.") from exc
        except OSError:
            raise ThirdPartyServiceError("Layanan ekstraksi dokumen belum tersedia di server.") from None

    @staticmethod
    def _has_pdf_signature(file_path: str) -> bool:
        try:
            with open(file_path, "rb") as source:
                return source.read(5) == b"%PDF-"
        except OSError:
            return False

    def _extract_scanned_pdf_text(self, file_path: str, existing_text: str, child_env: dict) -> str:
        """OCR short/scanned PDFs page by page with explicit CPU, page, and disk bounds."""
        try:
            info = subprocess.run(
                ["pdfinfo", file_path],
                stdout=subprocess.PIPE,
                stderr=subprocess.DEVNULL,
                env=child_env,
                timeout=10,
                check=False,
            )
        except subprocess.TimeoutExpired as exc:
            raise ThirdPartyServiceError("Pemeriksaan PDF melewati batas waktu.") from exc
        except OSError:
            raise ThirdPartyServiceError("Layanan OCR PDF belum tersedia di server.") from None
        if info.returncode != 0:
            if existing_text:
                return existing_text
            raise ValueError("Isi PDF tidak dapat dibaca. Unggah ulang salinan dokumen yang valid.")
        info_text = info.stdout.decode("utf-8", errors="replace")
        page_match = re.search(r"(?m)^Pages:\s+(\d+)\s*$", info_text)
        if not page_match:
            if existing_text:
                return existing_text
            raise ValueError("Jumlah halaman PDF tidak dapat dibaca.")
        page_count = int(page_match.group(1))
        if page_count < 1:
            if existing_text:
                return existing_text
            raise ValueError("PDF tidak memiliki halaman yang dapat dibaca.")
        if page_count > MAX_OCR_PDF_PAGES:
            raise ValueError(
                f"PDF hasil scan maksimal {MAX_OCR_PDF_PAGES} halaman untuk OCR yang aman."
            )

        recognized_pages = []
        try:
            with tempfile.TemporaryDirectory(prefix="healty-lab-ocr-") as work_dir:
                for page_number in range(1, page_count + 1):
                    output_prefix = os.path.join(work_dir, f"page-{page_number}")
                    try:
                        rendered = subprocess.run(
                            [
                                "pdftoppm", "-f", str(page_number), "-l", str(page_number),
                                "-scale-to", "1800", "-singlefile", "-png", file_path,
                                output_prefix,
                            ],
                            stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL,
                            env=child_env,
                            timeout=15,
                            check=False,
                        )
                    except subprocess.TimeoutExpired as exc:
                        raise ThirdPartyServiceError("Perenderan halaman PDF melewati batas waktu.") from exc
                    if rendered.returncode != 0:
                        if existing_text and not recognized_pages:
                            return existing_text
                        raise ValueError("Halaman PDF tidak dapat dirender untuk dibaca.")
                    image_path = f"{output_prefix}.png"
                    try:
                        image_size = os.path.getsize(image_path)
                    except OSError:
                        raise ValueError("Halaman PDF tidak menghasilkan gambar yang valid.") from None
                    if image_size <= 0 or image_size > MAX_RENDERED_PDF_PAGE_BYTES:
                        raise ValueError("Resolusi halaman PDF terlalu besar untuk diproses dengan aman.")
                    try:
                        recognized_pages.append(self._extract_image_text(image_path))
                    except ValueError as exc:
                        if "Tidak ada teks yang terbaca" not in str(exc):
                            raise
                recognized = "\n".join(text for text in recognized_pages if text).strip()
                if len(existing_text) + len(recognized) > MAX_EXTRACTED_MARKDOWN_BYTES:
                    raise ValueError("Teks hasil OCR terlalu besar untuk dianalisis.")
                combined = "\n".join(part for part in (existing_text, recognized) if part).strip()
                if not combined:
                    raise ValueError("Tidak ada teks hasil laboratorium yang terbaca pada PDF.")
                return combined
        except OSError:
            raise ThirdPartyServiceError("Layanan OCR PDF belum tersedia di server.") from None

    @staticmethod
    def _preprocess_lab_image_for_ocr(file_path: str, work_dir: str) -> str:
        """Normalize EXIF orientation, upscale small lab photos, and boost contrast for Tesseract."""
        try:
            from PIL import Image, ImageOps, UnidentifiedImageError
        except ImportError:
            return file_path

        out_path = os.path.join(work_dir, "ocr_preprocessed.png")
        try:
            with Image.open(file_path) as img:
                img = ImageOps.exif_transpose(img).convert("L")
                if img.width < 1600:
                    scale = max(2, (1600 + img.width - 1) // img.width)
                    img = img.resize((img.width * scale, img.height * scale), Image.Resampling.LANCZOS)
                img = ImageOps.autocontrast(img, cutoff=1)
                img.save(out_path, format="PNG")
            return out_path
        except (UnidentifiedImageError, OSError, ValueError):
            return file_path

    @staticmethod
    def _lab_signal_score(text: str) -> int:
        """Score OCR candidates by complete-looking lab rows, not raw text length."""
        score = 0
        for line in text.splitlines():
            if (
                find_loinc_entry(line)
                and re.search(r"\d", line)
                and DocumentExtractor._extract_unit(line)
            ):
                score += 1
        return score

    @staticmethod
    def _run_tesseract_candidate(
        input_path: str,
        language: str,
        page_segmentation_mode: int,
        child_env: dict,
    ) -> str:
        process = subprocess.Popen(
            [
                "tesseract", input_path, "stdout", "-l", language,
                "--psm", str(page_segmentation_mode),
                "-c", "preserve_interword_spaces=1",
            ],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env=child_env,
        )
        if process.stdout is None:
            process.kill()
            raise ThirdPartyServiceError("Output OCR tidak tersedia.")
        output = bytearray()
        output_too_large = threading.Event()

        def collect_bounded_output() -> None:
            while True:
                chunk = process.stdout.read(16 * 1024)
                if not chunk:
                    return
                if len(output) + len(chunk) > MAX_EXTRACTED_MARKDOWN_BYTES:
                    output_too_large.set()
                    process.kill()
                    return
                output.extend(chunk)

        reader = threading.Thread(target=collect_bounded_output, daemon=True)
        reader.start()
        try:
            return_code = process.wait(timeout=TESSERACT_TIMEOUT_SECONDS)
        except subprocess.TimeoutExpired as exc:
            process.kill()
            process.wait()
            reader.join()
            process.stdout.close()
            raise ThirdPartyServiceError("Pembacaan gambar melewati batas waktu.") from exc
        reader.join()
        process.stdout.close()
        if output_too_large.is_set():
            raise ValueError("Teks hasil OCR terlalu besar untuk dianalisis.")
        if return_code != 0:
            raise ThirdPartyServiceError("Layanan OCR belum berhasil membaca gambar.")
        return output.decode("utf-8", errors="replace").strip()

    def _extract_image_text(self, file_path: str) -> str:
        """Run bounded offline OCR for image reports accepted by the upload API."""
        child_env = {
            "PATH": os.environ.get("PATH", ""),
            "LANG": os.environ.get("LANG", "C.UTF-8"),
            "LC_ALL": os.environ.get("LC_ALL", "C.UTF-8"),
        }
        language = os.environ.get("TESSERACT_LANGUAGES", TESSERACT_LANGUAGE_DEFAULT)
        if not re.fullmatch(r"[a-zA-Z0-9_+.-]{2,32}", language):
            raise ThirdPartyServiceError("Konfigurasi bahasa OCR tidak valid.")
        try:
            with tempfile.TemporaryDirectory(prefix="healty_ocr_") as work_dir:
                ocr_input_path = self._preprocess_lab_image_for_ocr(file_path, work_dir)
                candidates = [
                    self._run_tesseract_candidate(ocr_input_path, language, psm, child_env)
                    for psm in (6, 11)
                ]
            extracted = max(
                candidates,
                key=lambda candidate: (self._lab_signal_score(candidate), len(candidate)),
            ).strip()
            if not extracted:
                raise ValueError("Tidak ada teks yang terbaca pada gambar. Unggah foto yang lebih jelas.")
            return extracted
        except subprocess.TimeoutExpired as exc:
            raise ThirdPartyServiceError("Pembacaan gambar melewati batas waktu.") from exc
        except OSError:
            raise ThirdPartyServiceError("Layanan OCR belum tersedia di server.") from None

    def _parse_numeric_value(self, val_str: str) -> Optional[float]:
        """
        Membersihkan format angka Indonesia atau internasional:
        Contoh: '14,5' -> 14.5; '150.000' -> 150000.0; '9.2' -> 9.2
        """
        cleaned = val_str.strip().replace(" ", "")
        if "," in cleaned and "." in cleaned:
            decimal_mark = "," if cleaned.rfind(",") > cleaned.rfind(".") else "."
            grouping_mark = "." if decimal_mark == "," else ","
            cleaned = cleaned.replace(grouping_mark, "").replace(decimal_mark, ".")
        elif "," in cleaned or "." in cleaned:
            mark = "," if "," in cleaned else "."
            if re.fullmatch(rf"\d{{1,3}}(?:{re.escape(mark)}\d{{3}})+", cleaned):
                cleaned = cleaned.replace(mark, "")
            else:
                cleaned = cleaned.replace(mark, ".")
        try:
            value = float(cleaned)
            return value if value == value and abs(value) != float("inf") else None
        except ValueError:
            return None

    @staticmethod
    def _normalize_unit(unit: str) -> str:
        return re.sub(r"\s", "", unit.lower().replace("μ", "u").replace("µ", "u")).replace("microliter", "ul")

    def _normalize_lab_unit(self, source_unit: str, entry: dict, value: float) -> Optional[float]:
        """Convert only recognized equivalent units; reject unsupported/missing units."""
        source = self._normalize_unit(source_unit).replace("×", "x")
        target = self._normalize_unit(entry["unit"]).replace("×", "x")
        if source == target:
            return value

        if entry["canonical_name"] == "Hemoglobin":
            if source in {"g/l", "gpl"} and target == "g/dl":
                return value / 10
            if source in {"mg/dl", "mgperdl"} and target == "g/dl":
                return value / 1000

        per_ul = {"/ul", "ul-1", "cells/ul", "cell/ul", "10^3/ul", "10*3/ul", "10³/ul", "10e3/ul", "x10^3/ul", "x10³/ul", "10^3cells/ul", "10³cells/ul", "ribu/ul", "rb/ul", "k/ul", "thousand/ul"}
        if entry["unit"] == "/uL" and source in per_ul:
            if source.startswith(("10^3", "10*3", "10³", "10e3", "x10^3", "x10³", "ribu", "rb/", "k/", "thousand")):
                return value * 1000
            return value

        if entry["unit"] == "10^6/uL" and source in {"10^6/ul", "x10^6/ul", "10⁶/ul", "million/ul"}:
            return value
        if entry["unit"] == "10^6/uL" and source == "1076/ul":
            # Common OCR rendering of the superscript caret in "10^6/uL".
            return value
        return None

    @staticmethod
    def _extract_unit(text: str) -> Optional[str]:
        match = re.search(
            r"(?i)(?:g\s*/\s*d[lL]|g\s*/\s*[lL]|mg\s*/\s*d[lL]|"
            r"(?:x\s*)?(?:10\s*(?:\^\s*3|\^\s*6|³|⁶|e3)|10\s*\*\s*3)\s*(?:cells?\s*)?\s*/\s*[uµμ]?[lL]|"
            r"(?:ribu|rb|k|thousand)\s*/\s*[uµμ]?[lL]|"
            r"10\s*\^\s*6\s*/\s*[uµμ]?[lL]|1076\s*/\s*[uµμ]?[lL]|million\s*/\s*[uµμ]?[lL]|"
            r"cells?\s*/\s*[uµμ]?[lL]|/[uµμ]?[lL]|%|mg\s*/\s*[dD][lL]|"
            r"(?:IU|mIU|U)\s*/\s*[lL]|[uµμ]?kat\s*/\s*[lL]|fL|pg)",
            text,
        )
        return match.group(0).strip() if match else None

    def _extract_result(self, text: str, entry: dict, table_unit: Optional[str] = None) -> Optional[Tuple[float, str]]:
        # LOINC codes and reference intervals are metadata, never measured results.
        cleaned = re.sub(r"(?i)\bLOINC\s*:?\s*\d{3,5}-\d\b", " ", text)
        cleaned = re.sub(r"(?<!\w)\d{3,5}-\d(?!\w)", " ", cleaned)
        ref = re.search(r"(?i)(?:nilai\s+rujukan|reference|normal|ref(?:erence)?\.?\s*range|rujukan)\s*[:=]?", cleaned)
        if ref:
            cleaned = cleaned[:ref.start()]

        aliases = sorted(entry["aliases"], key=len, reverse=True)
        result_text = None
        for alias in aliases:
            match = re.search(r"(?<!\w)" + re.escape(alias) + r"(?!\w)", cleaned, re.IGNORECASE)
            if match:
                result_text = cleaned[match.end():]
                break
        if result_text is None:
            return None

        explicit_unit = self._extract_unit(result_text) or table_unit
        if not explicit_unit:
            return None
        unit_match = re.search(re.escape(explicit_unit), result_text, flags=re.IGNORECASE)
        # A report row normally places the measured result before its unit and
        # the reference interval after it. Restricting the result side prevents
        # OCR that drops a range dash ("3.5 7.2") from creating three results.
        numeric_text = result_text[:unit_match.start()] if unit_match else result_text
        # Exclude interval endpoints (13 - 17) while retaining a preceding result (7 g/dL).
        without_ranges = re.sub(
            r"(?<![\w.])\d+(?:[.,]\d+)?\s*[-–—~=]\s*\d+(?:[.,]\d+)?(?![\w.])",
            " ", numeric_text,
        )
        numeric_tokens = re.findall(r"(?<![\w.])[+-]?\d+(?:[.,]\d+)*(?![\w.])", without_ranges)
        if len(numeric_tokens) != 1:
            return None
        # A single separator followed by exactly three digits is ambiguous
        # across Indonesian decimal-comma and international grouping formats,
        # EXCEPT for integer cell counts in /uL (e.g. Leukosit 3.100 /uL).
        is_direct_per_ul = entry["unit"] == "/uL" and self._normalize_unit(explicit_unit) in {"/ul", "ul-1", "cells/ul", "cell/ul"}
        if re.fullmatch(r"[+-]?\d{1,3}[,.]\d{3}", numeric_tokens[0]) and not is_direct_per_ul:
            raise ValueError(
                f"Format angka untuk {entry['canonical_name']} ambigu. "
                "Unggah ulang laporan dengan angka tanpa pemisah ribuan "
                "atau gunakan format desimal yang terbaca jelas."
            )
        value = self._parse_numeric_value(numeric_tokens[0])
        if value is None:
            return None
        normalized = self._normalize_lab_unit(explicit_unit, entry, value)
        return (normalized, entry["unit"]) if normalized is not None else None

    def _extract_reference_interval(
        self,
        text: str,
        entry: dict,
        table_unit: Optional[str] = None,
    ) -> Optional[Tuple[float, float]]:
        """Use a clearly printed lab-specific interval when both bounds normalize safely."""
        cleaned = re.sub(r"(?i)\bLOINC\s*:?\s*\d{3,5}-\d\b", " ", text)
        aliases = sorted(entry["aliases"], key=len, reverse=True)
        result_text = None
        for alias in aliases:
            match = re.search(r"(?<!\w)" + re.escape(alias) + r"(?!\w)", cleaned, re.IGNORECASE)
            if match:
                result_text = cleaned[match.end():]
                break
        if result_text is None:
            return None

        range_pattern = re.compile(
            r"(?<![\w.])([+-]?\d+(?:[.,]\d+)?)\s*(?:-|–|—|\bto\b|\bs/d\b)\s*"
            r"([+-]?\d+(?:[.,]\d+)?)(?![\w.])",
            re.IGNORECASE,
        )
        candidates: list[re.Match[str]] = []
        # Prefer a parenthesized range so a date or a second measured value is never
        # mistaken for the lab's reference interval.
        for group in re.findall(r"[\[(]([^\])]+)[\])]", result_text):
            match = range_pattern.search(group)
            if match:
                candidates.append(match)
        if not candidates:
            marker = re.search(
                r"(?i)(?:nilai\s+rujukan|reference(?:\s+range)?|normal(?:\s+range)?|"
                r"rujukan|rentang(?:\s+normal)?)\s*[:=]?",
                result_text,
            )
            if marker:
                match = range_pattern.search(result_text[marker.end():])
                if match:
                    candidates.append(match)
        if len(candidates) != 1:
            return None

        explicit_unit = self._extract_unit(result_text) or table_unit
        if not explicit_unit:
            return None
        lower = self._parse_numeric_value(candidates[0].group(1))
        upper = self._parse_numeric_value(candidates[0].group(2))
        if lower is None or upper is None or lower >= upper:
            return None
        normalized_lower = self._normalize_lab_unit(explicit_unit, entry, lower)
        normalized_upper = self._normalize_lab_unit(explicit_unit, entry, upper)
        if normalized_lower is None or normalized_upper is None or normalized_lower >= normalized_upper:
            return None
        return normalized_lower, normalized_upper

    @staticmethod
    def _merge_multiline_lab_rows(lines: List[str]) -> List[str]:
        """Merge split OCR rows where a test name is on line N and its value+unit are on line N+1."""
        merged: List[str] = []
        idx = 0
        while idx < len(lines):
            current = lines[idx].strip()
            if not current:
                idx += 1
                continue
            entry = find_loinc_entry(current)
            has_number = bool(re.search(r"\d", current))
            if entry and not has_number and idx + 1 < len(lines):
                nxt = lines[idx + 1].strip()
                if nxt and not find_loinc_entry(nxt) and re.search(r"\d", nxt):
                    merged.append(f"{current}: {nxt}")
                    idx += 2
                    continue
            merged.append(current)
            idx += 1
        return merged

    @staticmethod
    def _is_reference_header(header: str) -> bool:
        normalized = re.sub(r"\s+", " ", header.strip().rstrip(":"))
        return bool(re.fullmatch(
            r"(?:ref(?:erence)?(?:\.?\s*(?:range|interval))?|normal(?:\s+range)?|"
            r"nilai\s+(?:rujukan|normal)|rentang(?:\s+(?:rujukan|normal))?)",
            normalized,
            re.IGNORECASE,
        ))

    def parse_lab_text(
        self,
        raw_text: str,
        gender: str,
        patient_age_years: Optional[int] = None,
    ) -> List[LabTestItem]:
        if gender not in {"male", "female"}:
            raise ValueError("Jenis acuan laboratorium harus dipilih sebagai male atau female.")
        """
        Melakukan parsing baris teks atau tabel Markdown hasil OCR / ekstraksi MarkItDown.
        Mencocokkan nama pemeriksaan dengan kamus LOINC Kemenkes dan mengevaluasi status klinis.
        """
        lines = self._merge_multiline_lab_rows(raw_text.splitlines())
        detected_items: List[LabTestItem] = []
        found_loinc_codes = set()
        table_headers: Optional[List[str]] = None

        for line in lines:
            line_str = line.strip()
            if not line_str or line_str.startswith("---") or line_str.startswith("#"):
                continue

            columns = [column.strip().lower() for column in line_str.strip("|").split("|")]
            if (len(columns) > 1 and any(word in " ".join(columns) for word in ("pemeriksaan", "parameter", "test"))
                    and any(header.strip() in {"hasil", "result", "value", "nilai"} for header in columns)):
                table_headers = columns
                continue

            # Cek apakah baris mengandung nama tes di kamus LOINC
            entry = find_loinc_entry(line_str)
            if not entry:
                continue

            loinc_code = entry["loinc_code"]
            if loinc_code in found_loinc_codes:
                # Hindari duplikasi tes yang sama dalam 1 dokumen
                continue

            table_unit = None
            table_reference = None
            if table_headers and "|" in line_str:
                values = [column.strip() for column in line_str.strip("|").split("|")]
                test_indices = [
                    i for i, header in enumerate(table_headers)
                    if any(term in header for term in ("pemeriksaan", "parameter", "test"))
                ]
                result_indices = [
                    i for i, header in enumerate(table_headers)
                    if header in {"hasil", "result", "value", "nilai"}
                ]
                unit_indices = [
                    i for i, header in enumerate(table_headers)
                    if "satuan" in header or header == "unit"
                ]
                reference_indices = [
                    i for i, header in enumerate(table_headers)
                    if self._is_reference_header(header)
                ]
                if (len(values) != len(table_headers) or len(test_indices) != 1
                        or len(result_indices) != 1 or len(unit_indices) > 1
                        or len(reference_indices) > 1):
                    raise ValueError(
                        "Kolom tabel hasil lab tidak dapat dipetakan dengan aman. "
                        "Pastikan nama pemeriksaan, hasil, dan satuan berada pada kolom terpisah."
                    )
                test_index, result_index = test_indices[0], result_indices[0]
                table_unit = values[unit_indices[0]] if unit_indices else None
                table_reference = values[reference_indices[0]] if reference_indices else None
                line_str = f"{values[test_index]}: {values[result_index]} {table_unit or ''}"
                if table_reference:
                    line_str += f" ({table_reference})"

            extracted = self._extract_result(line_str, entry, table_unit)
            if extracted is None:
                continue
            extracted_val, unit = extracted

            # Evaluasi status klinis secara deterministik berbasis standar Kemenkes
            reference_interval = self._extract_reference_interval(line_str, entry, table_unit)
            if patient_age_years is not None and patient_age_years < 18 and reference_interval is None:
                raise ValueError(
                    "Rentang rujukan khusus usia anak tidak terbaca pada laporan. "
                    "Unggah hasil lab yang mencantumkan nilai rujukan agar tidak memakai batas dewasa."
                )
            status, is_panic, ref_min, ref_max = evaluate_lab_value(
                entry,
                extracted_val,
                gender,
                reference_range=reference_interval,
                patient_age_years=patient_age_years,
            )

            item = LabTestItem(
                test_name=entry["canonical_name"],
                loinc_code=loinc_code,
                extracted_value=extracted_val,
                unit=unit,
                ref_min=ref_min,
                ref_max=ref_max,
                status=status,
                is_panic=is_panic,
                original_line=line_str
            )
            detected_items.append(item)
            found_loinc_codes.add(loinc_code)

        return detected_items
