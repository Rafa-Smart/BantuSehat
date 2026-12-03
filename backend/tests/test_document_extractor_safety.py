import io
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.ocr.document_extractor import (
    DocumentExtractor,
    MAX_EXTRACTED_MARKDOWN_BYTES,
)


class DocumentExtractorSafetyTests(unittest.TestCase):
    def setUp(self):
        self.document = tempfile.NamedTemporaryFile(suffix=".pdf")
        self.addCleanup(self.document.close)
        self.extractor = DocumentExtractor(markitdown_path=sys.executable)

    def test_subprocess_does_not_receive_backend_secrets(self):
        process = Mock()
        process.stdout = io.BytesIO(b"Hemoglobin | 14 g/dL")
        process.wait.return_value = 0
        with patch.dict(os.environ, {
            "GEMINI_API_KEY": "secret-gemini",
            "SUPABASE_SERVICE_ROLE_KEY": "secret-supabase",
            "PATH": os.environ.get("PATH", ""),
        }), patch("app.infrastructure.ocr.document_extractor.subprocess.Popen", return_value=process) as popen:
            output = self.extractor.convert_document_to_markdown(self.document.name)

        self.assertEqual(output, "Hemoglobin | 14 g/dL")
        options = popen.call_args.kwargs
        self.assertIs(options["stderr"], subprocess.DEVNULL)
        self.assertNotIn("GEMINI_API_KEY", options["env"])
        self.assertNotIn("SUPABASE_SERVICE_ROLE_KEY", options["env"])

    def test_extraction_output_is_bounded_before_it_is_accumulated(self):
        process = Mock()
        process.stdout = io.BytesIO(b"x" * (MAX_EXTRACTED_MARKDOWN_BYTES + 1))
        process.wait.return_value = 0
        with patch("app.infrastructure.ocr.document_extractor.subprocess.Popen", return_value=process):
            with self.assertRaisesRegex(ValueError, "terlalu besar"):
                self.extractor.convert_document_to_markdown(self.document.name)
        process.kill.assert_called_once()

    def test_converter_timeout_is_a_service_error_and_terminates_child(self):
        process = Mock()
        process.stdout = io.BytesIO(b"")
        process.wait.side_effect = [subprocess.TimeoutExpired("markitdown", 30), -9]
        with patch("app.infrastructure.ocr.document_extractor.subprocess.Popen", return_value=process):
            with self.assertRaises(ThirdPartyServiceError):
                self.extractor.convert_document_to_markdown(self.document.name)
        process.kill.assert_called_once()

    def test_converter_failure_is_reported_as_invalid_document_without_stderr(self):
        process = Mock()
        process.stdout = io.BytesIO(b"")
        process.wait.return_value = 1
        with patch("app.infrastructure.ocr.document_extractor.subprocess.Popen", return_value=process):
            with self.assertRaisesRegex(ValueError, "tidak dapat diekstrak") as error:
                self.extractor.convert_document_to_markdown(self.document.name)
        self.assertNotIn("private parser output", str(error.exception))

    def test_image_report_uses_bounded_indonesian_english_ocr(self):
        image = tempfile.NamedTemporaryFile(suffix=".png")
        self.addCleanup(image.close)
        processes = []
        for _ in range(2):
            process = Mock()
            process.stdout = io.BytesIO(b"Hemoglobin 14 g/dL")
            process.wait.return_value = 0
            processes.append(process)
        with patch.dict(os.environ, {
            "TESSERACT_LANGUAGES": "ind+eng",
            "GEMINI_API_KEY": "secret-gemini",
            "SUPABASE_SERVICE_ROLE_KEY": "secret-supabase",
            "PATH": os.environ.get("PATH", ""),
        }), patch("app.infrastructure.ocr.document_extractor.subprocess.Popen", side_effect=processes) as popen:
            output = self.extractor.convert_document_to_markdown(image.name)

        self.assertEqual(output, "Hemoglobin 14 g/dL")
        commands = [call.args[0] for call in popen.call_args_list]
        self.assertEqual([command[6] for command in commands], ["6", "11"])
        for command in commands:
            self.assertEqual(command[:6], ["tesseract", image.name, "stdout", "-l", "ind+eng", "--psm"])
            self.assertEqual(command[-2:], ["-c", "preserve_interword_spaces=1"])
        options = popen.call_args_list[0].kwargs
        self.assertIs(options["stderr"], subprocess.DEVNULL)
        self.assertNotIn("GEMINI_API_KEY", options["env"])
        self.assertNotIn("SUPABASE_SERVICE_ROLE_KEY", options["env"])

    def test_image_ocr_timeout_terminates_child_and_returns_safe_error(self):
        image = tempfile.NamedTemporaryFile(suffix=".jpg")
        self.addCleanup(image.close)
        process = Mock()
        process.stdout = io.BytesIO(b"")
        process.wait.side_effect = [subprocess.TimeoutExpired("tesseract", 30), -9]
        with patch("app.infrastructure.ocr.document_extractor.subprocess.Popen", return_value=process):
            with self.assertRaises(ThirdPartyServiceError) as error:
                self.extractor.convert_document_to_markdown(image.name)
        process.kill.assert_called_once()
        self.assertNotIn("private", str(error.exception))

    def test_short_scanned_pdf_is_rendered_and_ocrd_page_by_page(self):
        document = tempfile.NamedTemporaryFile(suffix=".pdf")
        self.addCleanup(document.close)
        document.write(b"%PDF-1.7\n")
        document.flush()
        converter = Mock()
        converter.stdout = io.BytesIO(b"Scanned report")
        converter.wait.return_value = 0
        ocr_processes = []
        for _ in range(2):
            ocr = Mock()
            ocr.stdout = io.BytesIO(b"Hemoglobin 14 g/dL")
            ocr.wait.return_value = 0
            ocr_processes.append(ocr)

        def run(command, **kwargs):
            if command[0] == "pdfinfo":
                return SimpleNamespace(returncode=0, stdout=b"Pages: 1\n")
            self.assertEqual(command[0], "pdftoppm")
            self.assertIn("-scale-to", command)
            Path(f"{command[-1]}.png").write_bytes(b"rendered-page")
            return SimpleNamespace(returncode=0, stdout=b"")

        with patch.dict(os.environ, {"TESSERACT_LANGUAGES": "ind+eng"}), patch(
            "app.infrastructure.ocr.document_extractor.subprocess.Popen",
            side_effect=[converter, *ocr_processes],
        ), patch("app.infrastructure.ocr.document_extractor.subprocess.run", side_effect=run):
            text = self.extractor.convert_document_to_markdown(document.name)

        self.assertIn("Scanned report", text)
        self.assertIn("Hemoglobin 14 g/dL", text)

    def test_scanned_pdf_page_limit_fails_without_silently_truncating(self):
        document = tempfile.NamedTemporaryFile(suffix=".pdf")
        self.addCleanup(document.close)
        document.write(b"%PDF-1.7\n")
        document.flush()
        converter = Mock()
        converter.stdout = io.BytesIO(b"short extracted text")
        converter.wait.return_value = 0
        with patch(
            "app.infrastructure.ocr.document_extractor.subprocess.Popen",
            return_value=converter,
        ), patch(
            "app.infrastructure.ocr.document_extractor.subprocess.run",
            return_value=SimpleNamespace(returncode=0, stdout=b"Pages: 11\n"),
        ):
            with self.assertRaisesRegex(ValueError, "maksimal 10 halaman"):
                self.extractor.convert_document_to_markdown(document.name)

    def test_scanned_pdf_uses_ocr_when_text_converter_cannot_extract_it(self):
        document = tempfile.NamedTemporaryFile(suffix=".pdf")
        self.addCleanup(document.close)
        document.write(b"%PDF-1.7\n")
        document.flush()
        converter = Mock()
        converter.stdout = io.BytesIO(b"")
        converter.wait.return_value = 1
        ocr_processes = []
        for _ in range(2):
            ocr = Mock()
            ocr.stdout = io.BytesIO(b"Hemoglobin 14 g/dL")
            ocr.wait.return_value = 0
            ocr_processes.append(ocr)

        def run(command, **kwargs):
            if command[0] == "pdfinfo":
                return SimpleNamespace(returncode=0, stdout=b"Pages: 1\n")
            Path(f"{command[-1]}.png").write_bytes(b"rendered-page")
            return SimpleNamespace(returncode=0, stdout=b"")

        with patch.dict(os.environ, {"TESSERACT_LANGUAGES": "ind+eng"}), patch(
            "app.infrastructure.ocr.document_extractor.subprocess.Popen",
            side_effect=[converter, *ocr_processes],
        ), patch("app.infrastructure.ocr.document_extractor.subprocess.run", side_effect=run):
            text = self.extractor.convert_document_to_markdown(document.name)

        self.assertEqual(text, "Hemoglobin 14 g/dL")


if __name__ == "__main__":
    unittest.main()
