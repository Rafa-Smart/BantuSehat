import os
import re
import shutil
import subprocess
from typing import List, Optional, Tuple
from app.domain.entities.lab_record import LabTestItem, LabValueStatus
from app.infrastructure.standards.loinc_kemenkes_dictionary import (
    find_loinc_entry,
    evaluate_lab_value
)

class DocumentExtractor:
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
            raise FileNotFoundError(f"Berkas dokumen tidak ditemukan: {file_path}")

        try:
            result = subprocess.run(
                [self.markitdown_bin, file_path],
                capture_output=True,
                text=True,
                check=True,
                timeout=30
            )
            return result.stdout.strip()
        except subprocess.CalledProcessError as e:
            raise RuntimeError(f"Gagal memproses dokumen dengan MarkItDown: {e.stderr}")
        except FileNotFoundError:
            raise RuntimeError(f"Binary markitdown tidak ditemukan di sistem: {self.markitdown_bin}")

    def _parse_numeric_value(self, val_str: str) -> Optional[float]:
        """
        Membersihkan format angka Indonesia atau internasional:
        Contoh: '14,5' -> 14.5; '150.000' -> 150000.0; '9.2' -> 9.2
        """
        cleaned = val_str.strip().replace(" ", "")
        
        # Format ribuan Indonesia: misal 150.000 atau 4.500 (bila ada 3 digit setelah titik dan tidak ada koma)
        if re.match(r"^\d{1,3}\.\d{3}$", cleaned):
            cleaned = cleaned.replace(".", "")
            try:
                return float(cleaned)
            except ValueError:
                return None

        # Format desimal Indonesia dengan koma: misal 14,5 atau 0,8
        if "," in cleaned and "." not in cleaned:
            cleaned = cleaned.replace(",", ".")

        # Hilangkan karakter non-numerik di depan/belakang kecuali titik desimal
        cleaned = re.sub(r"[^\d.]", "", cleaned)
        if not cleaned:
            return None

        try:
            return float(cleaned)
        except ValueError:
            return None

    def parse_lab_text(self, raw_text: str, gender: str = "male") -> List[LabTestItem]:
        """
        Melakukan parsing baris teks atau tabel Markdown hasil OCR / ekstraksi MarkItDown.
        Mencocokkan nama pemeriksaan dengan kamus LOINC Kemenkes dan mengevaluasi status klinis.
        """
        lines = raw_text.splitlines()
        detected_items: List[LabTestItem] = []
        found_loinc_codes = set()

        for line in lines:
            line_str = line.strip()
            if not line_str or line_str.startswith("---") or line_str.startswith("#"):
                continue

            # Cek apakah baris mengandung nama tes di kamus LOINC
            entry = find_loinc_entry(line_str)
            if not entry:
                continue

            loinc_code = entry["loinc_code"]
            if loinc_code in found_loinc_codes:
                # Hindari duplikasi tes yang sama dalam 1 dokumen
                continue

            # Bersihkan karakter pemisah kolom markdown (|) atau tab atau colon (:)
            tokens = [t.strip() for t in re.split(r"[|:\t]", line_str) if t.strip()]

            extracted_val: Optional[float] = None

            # Cari token yang merupakan nilai numerik
            for tok in tokens:
                m = re.search(r"(\d+(?:[.,]\d+)?)", tok)
                if m:
                    candidate = self._parse_numeric_value(m.group(1))
                    if candidate is not None:
                        # Abaikan jika angka ini sama persis dengan angka kode LOINC (misal 718 dari 718-7)
                        if str(int(candidate)) in loinc_code:
                            continue
                        extracted_val = candidate
                        break

            # Jika belum ketemu dari token, cari regex angka umum pada baris
            if extracted_val is None:
                matches = re.findall(r"(\d+(?:[.,]\d+)?)", line_str)
                for num_str in matches:
                    cand = self._parse_numeric_value(num_str)
                    if cand is not None and str(int(cand)) not in loinc_code:
                        extracted_val = cand
                        break

            if extracted_val is None:
                continue

            # Evaluasi status klinis secara deterministik berbasis standar Kemenkes
            status, is_panic, ref_min, ref_max = evaluate_lab_value(entry, extracted_val, gender)

            item = LabTestItem(
                test_name=entry["canonical_name"],
                loinc_code=loinc_code,
                extracted_value=extracted_val,
                unit=entry["unit"],
                ref_min=ref_min,
                ref_max=ref_max,
                status=status,
                is_panic=is_panic,
                original_line=line_str
            )
            detected_items.append(item)
            found_loinc_codes.add(loinc_code)

        return detected_items
