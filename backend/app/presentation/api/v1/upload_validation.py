from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncIterator, Iterable, Optional
import io
import os
import tempfile
import warnings
import zipfile

from PIL import Image, UnidentifiedImageError

from fastapi import HTTPException, UploadFile, status


MAX_MEDICAL_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_MEDICAL_REQUEST_BODY_BYTES = MAX_MEDICAL_UPLOAD_BYTES + 1024 * 1024
MAX_IMAGE_PIXELS = 40_000_000
MAX_OFFICE_EXPANDED_BYTES = 50 * 1024 * 1024
MAX_OFFICE_ENTRIES = 2_000


def validate_upload_metadata(
    file: UploadFile,
    allowed_extensions: Iterable[str],
    allowed_content_types: Iterable[str],
) -> str:
    """Validate safe upload metadata before a file reaches a use case."""
    filename = Path(file.filename or "").name
    extension = Path(filename).suffix.lower()
    allowed_exts = {ext.lower() for ext in allowed_extensions}
    if extension not in allowed_exts:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Format berkas tidak didukung. Gunakan: {', '.join(sorted(allowed_exts))}.",
        )

    content_type = (file.content_type or "").lower()
    allowed_types = {content.lower() for content in allowed_content_types}
    # Mobile file pickers may report application/octet-stream even for a valid
    # local file. The extension and byte signature are checked separately.
    if content_type and content_type not in allowed_types and content_type != "application/octet-stream":
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Content-Type berkas tidak sesuai dengan format yang didukung.",
        )
    return extension


def validate_upload_size(size: int) -> None:
    if size <= 0:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Berkas kosong atau tidak dapat dibaca.",
        )
    if size > MAX_MEDICAL_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Ukuran berkas medis maksimal 10 MB.",
        )


def validate_document_signature(header: bytes, extension: str) -> None:
    """Check document container bytes rather than trusting filename and MIME headers."""
    valid = {
        ".pdf": header.startswith(b"%PDF-"),
        ".docx": header.startswith(b"PK\x03\x04"),
        ".xlsx": header.startswith(b"PK\x03\x04"),
        ".png": header.startswith(b"\x89PNG\r\n\x1a\n"),
        ".jpg": header.startswith(b"\xff\xd8\xff"),
        ".jpeg": header.startswith(b"\xff\xd8\xff"),
    }
    if not valid.get(extension, False):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Isi berkas tidak sesuai dengan format dokumen yang dipilih.",
        )


def validate_office_archive(file_path: str, extension: str) -> None:
    """Bound OOXML archive metadata and reject malformed or unsafe member paths."""
    if extension not in {".docx", ".xlsx"}:
        return
    try:
        with zipfile.ZipFile(file_path) as archive:
            entries = archive.infolist()
            if len(entries) > MAX_OFFICE_ENTRIES:
                raise HTTPException(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    detail="Dokumen Office memiliki terlalu banyak komponen untuk diproses.",
                )
            total_size = sum(entry.file_size for entry in entries)
            if total_size > MAX_OFFICE_EXPANDED_BYTES:
                raise HTTPException(
                    status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                    detail="Isi dokumen Office terlalu besar setelah dibuka.",
                )
            for entry in entries:
                parts = entry.filename.replace("\\", "/").split("/")
                if entry.filename.startswith(("/", "\\")) or ".." in parts:
                    raise HTTPException(
                        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                        detail="Dokumen Office memiliki struktur arsip yang tidak aman.",
                    )
            required = {
                ".docx": {"[Content_Types].xml", "word/document.xml"},
                ".xlsx": {"[Content_Types].xml", "xl/workbook.xml"},
            }[extension]
            if not required.issubset({entry.filename for entry in entries}):
                raise HTTPException(
                    status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                    detail="Dokumen Office tidak memiliki struktur DOCX/XLSX yang valid.",
                )
    except HTTPException:
        raise
    except (OSError, zipfile.BadZipFile, RuntimeError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Arsip dokumen Office rusak atau tidak didukung.",
        ) from exc


def validate_medical_document_file(file_path: str, header: bytes, extension: str) -> None:
    """Validate the container and fully inspect image reports before conversion."""
    validate_document_signature(header, extension)
    if extension in {".png", ".jpg", ".jpeg"}:
        try:
            image_bytes = Path(file_path).read_bytes()
        except OSError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="Berkas dokumen tidak dapat dibaca.",
            ) from exc
        validate_image_signature(image_bytes, extension)
    validate_office_archive(file_path, extension)


def validate_image_signature(data: bytes, extension: str) -> None:
    """Verify the actual image container and reject oversized/decompression-bomb inputs."""
    expected_formats = {
        ".jpg": "JPEG",
        ".jpeg": "JPEG",
        ".png": "PNG",
        ".webp": "WEBP",
    }
    expected = expected_formats.get(extension)
    if expected is None:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Format gambar tidak didukung.",
        )
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as image:
                if image.format != expected:
                    raise HTTPException(
                        status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
                        detail=f"Isi berkas bukan {expected} yang valid.",
                    )
                width, height = image.size
                if width <= 0 or height <= 0 or width * height > MAX_IMAGE_PIXELS:
                    raise HTTPException(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        detail="Resolusi gambar terlalu besar untuk diproses dengan aman.",
                    )
                image.verify()
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError,
            Image.DecompressionBombWarning) as exc:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Isi berkas gambar rusak atau tidak didukung.",
        ) from exc


async def read_validated_image_upload(file: UploadFile) -> bytes:
    """Validate upload metadata, bounded byte length, and decoded image container."""
    extension = validate_upload_metadata(
        file,
        allowed_extensions={".jpg", ".jpeg", ".png", ".webp"},
        allowed_content_types={"image/jpeg", "image/png", "image/webp"},
    )
    image_bytes = await file.read(MAX_MEDICAL_UPLOAD_BYTES + 1)
    validate_upload_size(len(image_bytes))
    validate_image_signature(image_bytes, extension)
    return image_bytes


@asynccontextmanager
async def validated_medical_document_tempfile(file: UploadFile) -> AsyncIterator[str]:
    """Stream an uploaded medical document to a validated temporary file and clean up."""
    suffix = validate_upload_metadata(
        file,
        allowed_extensions={".pdf", ".docx", ".xlsx", ".png", ".jpg", ".jpeg"},
        allowed_content_types={
            "application/pdf",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "image/png",
            "image/jpeg",
        },
    )
    tmp_path: Optional[str] = None
    total_size = 0
    prefix = bytearray()
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
            tmp_path = tmp.name
            while True:
                chunk = await file.read(1024 * 1024)
                if not chunk:
                    break
                total_size += len(chunk)
                if total_size > MAX_MEDICAL_UPLOAD_BYTES:
                    raise HTTPException(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        detail="Ukuran berkas medis maksimal 10 MB.",
                    )
                if len(prefix) < 16:
                    prefix.extend(chunk[: 16 - len(prefix)])
                tmp.write(chunk)
        validate_upload_size(total_size)
        # Lab reports may be image scans; enforce pixel and archive bounds before parsing.
        validate_medical_document_file(tmp_path, bytes(prefix), suffix)
        yield tmp_path
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.remove(tmp_path)


