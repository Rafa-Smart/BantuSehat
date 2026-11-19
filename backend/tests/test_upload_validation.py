import io
import os
import sys
import tempfile
import unittest
import zipfile

from fastapi import HTTPException
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))
from app.presentation.api.v1.upload_validation import (
    MAX_MEDICAL_UPLOAD_BYTES,
    validate_document_signature,
    validate_image_signature,
    validate_medical_document_file,
    validate_office_archive,
    validate_upload_size,
)


def image_bytes(fmt: str) -> bytes:
    output = io.BytesIO()
    Image.new("RGB", (120, 120), color="red").save(output, format=fmt)
    return output.getvalue()


class UploadValidationTests(unittest.TestCase):
    def test_valid_containers_must_match_the_file_extension(self):
        for extension, fmt in ((".jpg", "JPEG"), (".png", "PNG"), (".webp", "WEBP")):
            with self.subTest(extension=extension):
                validate_image_signature(image_bytes(fmt), extension)

    def test_webp_extension_cannot_bypass_actual_format_validation(self):
        with self.assertRaises(HTTPException) as error:
            validate_image_signature(image_bytes("PNG"), ".webp")
        self.assertEqual(error.exception.status_code, 415)

    def test_truncated_image_is_rejected(self):
        with self.assertRaises(HTTPException) as error:
            validate_image_signature(b"\x89PNG\r\n\x1a\ntruncated", ".png")
        self.assertEqual(error.exception.status_code, 415)

    def test_lab_image_document_is_fully_decoded_and_pixel_bounded(self):
        output = io.BytesIO()
        Image.new("RGB", (6500, 6500), color="white").save(output, format="PNG")
        payload = output.getvalue()
        with tempfile.NamedTemporaryFile(suffix=".png") as image_file:
            image_file.write(payload)
            image_file.flush()
            with self.assertRaises(HTTPException) as error:
                validate_medical_document_file(image_file.name, payload[:16], ".png")
        self.assertEqual(error.exception.status_code, 413)

    def test_lab_upload_accepts_a_valid_image_report(self):
        payload = image_bytes("PNG")
        with tempfile.NamedTemporaryFile(suffix=".png") as image_file:
            image_file.write(payload)
            image_file.flush()
            validate_medical_document_file(image_file.name, payload[:16], ".png")

    def test_document_container_must_match_extension(self):
        validate_document_signature(b"%PDF-1.7", ".pdf")
        validate_document_signature(b"PK\x03\x04payload", ".docx")
        with self.assertRaises(HTTPException) as error:
            validate_document_signature(b"plain text", ".pdf")
        self.assertEqual(error.exception.status_code, 415)

    def test_upload_size_is_rejected_above_the_shared_limit(self):
        validate_upload_size(MAX_MEDICAL_UPLOAD_BYTES)
        with self.assertRaises(HTTPException) as error:
            validate_upload_size(MAX_MEDICAL_UPLOAD_BYTES + 1)
        self.assertEqual(error.exception.status_code, 413)

    def test_ooxml_archives_require_expected_members_and_safe_paths(self):
        with tempfile.NamedTemporaryFile(suffix=".docx") as office:
            with zipfile.ZipFile(office.name, "w") as archive:
                archive.writestr("[Content_Types].xml", "types")
                archive.writestr("word/document.xml", "document")
            validate_office_archive(office.name, ".docx")

            with zipfile.ZipFile(office.name, "w") as archive:
                archive.writestr("[Content_Types].xml", "types")
                archive.writestr("../escape.txt", "unsafe")
            with self.assertRaises(HTTPException) as error:
                validate_office_archive(office.name, ".docx")
            self.assertEqual(error.exception.status_code, 415)

    def test_non_zip_file_cannot_claim_to_be_docx(self):
        with tempfile.NamedTemporaryFile(suffix=".docx") as office:
            office.write(b"PK\x03\x04not-a-zip")
            office.flush()
            with self.assertRaises(HTTPException) as error:
                validate_office_archive(office.name, ".docx")
            self.assertEqual(error.exception.status_code, 415)


if __name__ == "__main__":
    unittest.main()
