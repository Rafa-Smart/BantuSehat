"""Scenario harness for DocumentExtractor.convert_document_to_markdown (Task 9).

The OCR/conversion binaries are never executed: subprocess.Popen / subprocess.run are replaced
by recording fakes (command, stdin/stdout/stderr targets, env, timeout, wait/kill/close calls)
and pytesseract-free tesseract output is scripted. Result = outcome repr (value or exception with
cause chain), the ordered subprocess event log, and the temp work dir cleanup state.
"""

import io
import os
import re
import subprocess
import sys
import tempfile
from types import SimpleNamespace
from unittest.mock import patch

from app.infrastructure.ocr import document_extractor as module
from app.infrastructure.ocr.document_extractor import DocumentExtractor

LAB_ROW = b"Hemoglobin 14 g/dL"
LONG_LAB = (b"Hemoglobin 14 g/dL 12 - 16\n" * 6)
LONG_NO_LAB = b"Ini adalah paragraf deskriptif tanpa nilai laboratorium yang berarti. " * 3
PDF_MAGIC = b"%PDF-1.7\n"
PNG_STUB = b"\x89PNG\r\n"
LANG_ENV = {"TESSERACT_LANGUAGES": "ind+eng"}


class _Stdout(io.BytesIO):
    owner = None

    def close(self):
        if self.owner is not None and self.owner.log is not None:
            self.owner.log.append((self.owner.tag, "stdout.close"))
        super().close()


class FakeProc:
    """Scripted subprocess.Popen result. wait: int return code or list of int/exception."""

    def __init__(self, out=b"", wait=0, stdout_none=False, log=None, tag=""):
        self.stdout = None if stdout_none else _Stdout(out)
        if self.stdout is not None:
            self.stdout.owner = self
        self._wait = list(wait) if isinstance(wait, (list, tuple)) else [wait]
        self.log = log
        self.tag = tag
        self.stdout_closed = False

    def wait(self, timeout=None):
        self.log.append((self.tag, "wait", timeout))
        item = self._wait.pop(0) if len(self._wait) > 1 else self._wait[0]
        if isinstance(item, BaseException):
            raise item
        return item

    def kill(self):
        self.log.append((self.tag, "kill"))


class Env:
    """One scenario's fake subprocess world."""

    def __init__(self, popen=(), run=None, work_root=None):
        self.log = []
        self.popen_items = list(popen)
        self.run_items = {k: list(v) for k, v in (run or {}).items()}
        self.work_root = work_root
        self.popen_count = 0

    def popen(self, command, **kwargs):
        self.log.append(("Popen", self.norm(command), self.norm_kwargs(kwargs)))
        item = self.popen_items.pop(0)
        if isinstance(item, BaseException):
            raise item
        self.popen_count += 1
        item.log = self.log
        item.tag = f"proc{self.popen_count}"
        return item

    def run(self, command, **kwargs):
        self.log.append(("run", self.norm(command), self.norm_kwargs(kwargs)))
        item = self.run_items[command[0]].pop(0)
        if isinstance(item, BaseException):
            raise item
        if "png" in item:
            size = item["png"]
            if size is not None:
                with open(f"{command[-1]}.png", "wb") as handle:
                    handle.truncate(size) if size > 100 else handle.write(b"x" * size)
        return SimpleNamespace(returncode=item.get("rc", 0), stdout=item.get("stdout", b""))

    def norm(self, value):
        if isinstance(value, (list, tuple)):
            return [self.norm(v) for v in value]
        if isinstance(value, str):
            text = value
            if self.work_root:
                text = text.replace(self.work_root, "<TMP>")
            text = re.sub(r"healty[-_](?:lab-)?ocr[-_][A-Za-z0-9_]+", "<WORK>", text)
            return text.replace(sys.executable, "<PY>")
        return value

    def norm_kwargs(self, kwargs):
        out = {}
        for key, value in sorted(kwargs.items()):
            if key == "preexec_fn":
                # Child memory/CPU ceilings are verified by tests/test_bounded_subprocess_limits.py.
                # A callable cannot be pinned in a JSON golden, and the golden stays valid.
                continue
            if key == "env":
                out[key] = dict(sorted(value.items()))
            elif value is subprocess.PIPE:
                out[key] = "PIPE"
            elif value is subprocess.DEVNULL:
                out[key] = "DEVNULL"
            else:
                out[key] = self.norm(value)
        return out


def timeout(cmd="x", secs=1):
    return subprocess.TimeoutExpired(cmd, secs)


def ok_png(size=64):
    return {"rc": 0, "png": size}


def pdfinfo(pages):
    return {"rc": 0, "stdout": f"Title: x\nPages:          {pages}\nEncrypted: no\n".encode()}


def tess(text, rc=0):
    return FakeProc(text, wait=rc)


PDF_OCR_RUN = {"pdfinfo": [pdfinfo(1)], "pdftoppm": [ok_png()]}

# name -> dict(suffix, content, popen, run, env, no_file)
SCENARIOS = {
    "missing_file": dict(no_file=True),
    "docx_ok": dict(suffix=".docx", popen=[FakeProc(b"  Hemoglobin | 14 g/dL \n")]),
    "docx_empty_output": dict(suffix=".docx", popen=[FakeProc(b"")]),
    "docx_invalid_utf8": dict(suffix=".docx", popen=[FakeProc(b"Hemoglobin \xff\xfe 14")]),
    "docx_nonzero_rc": dict(suffix=".docx", popen=[FakeProc(b"partial", wait=1)]),
    "docx_too_large": dict(suffix=".docx", popen=[FakeProc(b"x" * 200_001)]),
    "docx_exactly_limit": dict(suffix=".docx", popen=[FakeProc(b"x" * 200_000)]),
    "docx_multi_chunk_too_large": dict(suffix=".docx", popen=[FakeProc(b"y" * (64 * 1024 * 4))]),
    "docx_timeout": dict(suffix=".docx", popen=[FakeProc(b"", wait=[timeout("md", 30), -9])]),
    "docx_stdout_none": dict(suffix=".docx", popen=[FakeProc(stdout_none=True)]),
    "docx_popen_oserror": dict(suffix=".docx", popen=[FileNotFoundError("no markitdown")]),
    "docx_popen_timeout": dict(suffix=".docx", popen=[timeout("md", 5)]),
    "xlsx_upper_ext": dict(suffix=".XLSX", popen=[FakeProc(b"Hematokrit 40 %")]),
    "pdf_good_text": dict(suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(LONG_LAB)]),
    "pdf_good_text_no_signature": dict(suffix=".pdf", content=b"not a pdf", popen=[FakeProc(b"short")]),
    "pdf_short_text_no_signature_empty": dict(suffix=".pdf", content=b"", popen=[FakeProc(b"")]),
    "pdf_long_text_no_lab_signal_no_signature": dict(suffix=".pdf", content=b"zz", popen=[FakeProc(LONG_NO_LAB)]),
    "pdf_rc_nonzero_no_signature": dict(suffix=".pdf", content=b"junk", popen=[FakeProc(b"", wait=2)]),
    "pdf_upper_suffix_scan": dict(suffix=".PDF", content=PDF_MAGIC, popen=[FakeProc(b"short"), tess(LAB_ROW), tess(b"")],
                                  run=PDF_OCR_RUN, env=LANG_ENV),
    "pdf_signature_unreadable": dict(suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short")], open_error=True),
    "pdf_scan_converter_fails_ocr_ok": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"", wait=1), tess(b"Hemoglobin 14 g/dL"), tess(b"Hb 14")],
        run=PDF_OCR_RUN, env=LANG_ENV),
    "pdf_short_text_plus_ocr": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"Scanned report"), tess(LAB_ROW), tess(LAB_ROW)],
        run=PDF_OCR_RUN, env=LANG_ENV),
    "pdf_long_no_lab_signal_plus_ocr": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(LONG_NO_LAB), tess(LAB_ROW), tess(b"")],
        run=PDF_OCR_RUN, env=LANG_ENV),
    "pdf_two_pages": dict(
        suffix=".pdf", content=PDF_MAGIC,
        popen=[FakeProc(b""), tess(b"Hemoglobin 14 g/dL"), tess(b"x"), tess(b"Hematokrit 40 %"), tess(b"Hematokrit 41 %")],
        run={"pdfinfo": [pdfinfo(2)], "pdftoppm": [ok_png(), ok_png()]}, env=LANG_ENV),
    "pdf_ten_pages_limit_ok": dict(
        suffix=".pdf", content=PDF_MAGIC,
        popen=[FakeProc(b"")] + [tess(b"Hemoglobin 14 g/dL") for _ in range(20)],
        run={"pdfinfo": [pdfinfo(10)], "pdftoppm": [ok_png() for _ in range(10)]}, env=LANG_ENV),
    "pdf_eleven_pages": dict(suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short")], run={"pdfinfo": [pdfinfo(11)]}),
    "pdf_zero_pages_no_text": dict(suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"", wait=1)], run={"pdfinfo": [pdfinfo(0)]}),
    "pdf_zero_pages_with_text": dict(suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short text")], run={"pdfinfo": [pdfinfo(0)]}),
    "pdf_pages_unparseable_no_text": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"", wait=1)], run={"pdfinfo": [{"rc": 0, "stdout": b"Title: x\n"}]}),
    "pdf_pages_unparseable_with_text": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short text")], run={"pdfinfo": [{"rc": 0, "stdout": b"Pages: many\n"}]}),
    "pdf_pdfinfo_rc_no_text": dict(suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"", wait=1)], run={"pdfinfo": [{"rc": 1}]}),
    "pdf_pdfinfo_rc_with_text": dict(suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short text")], run={"pdfinfo": [{"rc": 1}]}),
    "pdf_pdfinfo_timeout": dict(suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short")], run={"pdfinfo": [timeout("pdfinfo", 10)]}),
    "pdf_pdfinfo_missing": dict(suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short")], run={"pdfinfo": [FileNotFoundError("pdfinfo")]}),
    "pdf_render_timeout": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short")], run={"pdfinfo": [pdfinfo(1)], "pdftoppm": [timeout("pdftoppm", 15)]}),
    "pdf_render_missing": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short")], run={"pdfinfo": [pdfinfo(1)], "pdftoppm": [FileNotFoundError("pdftoppm")]}),
    "pdf_render_rc_with_existing_text": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short text")], run={"pdfinfo": [pdfinfo(1)], "pdftoppm": [{"rc": 1}]}),
    "pdf_render_rc_no_text": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"", wait=1)], run={"pdfinfo": [pdfinfo(1)], "pdftoppm": [{"rc": 1}]}),
    "pdf_render_rc_after_recognized_page": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short text"), tess(LAB_ROW), tess(LAB_ROW)],
        run={"pdfinfo": [pdfinfo(2)], "pdftoppm": [ok_png(), {"rc": 1}]}, env=LANG_ENV),
    "pdf_render_rc_after_empty_page_keeps_existing": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short text"), tess(b""), tess(b"")],
        run={"pdfinfo": [pdfinfo(2)], "pdftoppm": [ok_png(), {"rc": 1}]}, env=LANG_ENV),
    "pdf_png_missing": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short")], run={"pdfinfo": [pdfinfo(1)], "pdftoppm": [{"rc": 0, "png": None}]}),
    "pdf_png_empty": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short")], run={"pdfinfo": [pdfinfo(1)], "pdftoppm": [{"rc": 0, "png": 0}]}),
    "pdf_png_too_large": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short")],
        run={"pdfinfo": [pdfinfo(1)], "pdftoppm": [{"rc": 0, "png": 20 * 1024 * 1024 + 1}]}),
    "pdf_png_exactly_limit": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short"), tess(LAB_ROW), tess(LAB_ROW)],
        run={"pdfinfo": [pdfinfo(1)], "pdftoppm": [{"rc": 0, "png": 20 * 1024 * 1024}]}, env=LANG_ENV),
    "pdf_page_no_text_skipped_then_nothing": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b""), tess(b""), tess(b"  ")], run=PDF_OCR_RUN, env=LANG_ENV),
    "pdf_page_no_text_keeps_existing": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short text"), tess(b""), tess(b"")], run=PDF_OCR_RUN, env=LANG_ENV),
    "pdf_ocr_value_error_propagates": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short"), FakeProc(b"x" * 200_001)], run=PDF_OCR_RUN, env=LANG_ENV),
    "pdf_ocr_service_error_propagates": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short"), FakeProc(b"", wait=3)], run=PDF_OCR_RUN, env=LANG_ENV),
    "pdf_ocr_oserror_inside_workdir": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short"), FileNotFoundError("tesseract")], run=PDF_OCR_RUN, env=LANG_ENV),
    "pdf_combined_too_large": dict(
        suffix=".pdf", content=PDF_MAGIC,
        popen=[FakeProc(b"a" * 119 + b"\n")] + [tess(b"b " * 70_000) for _ in range(4)],
        run={"pdfinfo": [pdfinfo(2)], "pdftoppm": [ok_png(), ok_png()]}, env=LANG_ENV),
    "pdf_combined_just_over": dict(
        suffix=".pdf", content=PDF_MAGIC,
        popen=[FakeProc(b"a" * 100), tess(b"b" * 199_950), tess(b"b" * 10)],
        run=PDF_OCR_RUN, env=LANG_ENV),
    "pdf_bad_language_env_in_ocr": dict(
        suffix=".pdf", content=PDF_MAGIC, popen=[FakeProc(b"short")], run=PDF_OCR_RUN, env={"TESSERACT_LANGUAGES": "bad lang!"}),
    "png_ok_both_candidates": dict(suffix=".png", popen=[tess(b"Hemoglobin 14 g/dL"), tess(b"Hb")], env=LANG_ENV),
    "png_second_candidate_wins_signal": dict(suffix=".png", popen=[tess(b"zzzzzzzzzzzzzzzzzzzz"), tess(b"Hematokrit 40 %")], env=LANG_ENV),
    "png_longer_wins_on_tie": dict(suffix=".PNG", popen=[tess(b"abc"), tess(b"abcdef")], env=LANG_ENV),
    "png_equal_first_wins": dict(suffix=".png", popen=[tess(b"  one  "), tess(b"  two  ")], env=LANG_ENV),
    "jpg_ok": dict(suffix=".jpg", popen=[tess(b"Leukosit 7500 /uL"), tess(b"")]),
    "jpeg_ok_custom_language": dict(suffix=".jpeg", popen=[tess(b"Hb 14 g/dL"), tess(b"")], env={"TESSERACT_LANGUAGES": "eng"}),
    "image_empty_text": dict(suffix=".png", popen=[tess(b""), tess(b"   ")]),
    "image_bad_language": dict(suffix=".png", env={"TESSERACT_LANGUAGES": "a"}),
    "image_bad_language_chars": dict(suffix=".png", env={"TESSERACT_LANGUAGES": "ind eng"}),
    "image_language_long": dict(suffix=".png", env={"TESSERACT_LANGUAGES": "a" * 33}),
    "image_language_boundary": dict(suffix=".png", popen=[tess(b"x1"), tess(b"x2")], env={"TESSERACT_LANGUAGES": "a" * 32}),
    "image_language_symbols_ok": dict(suffix=".png", popen=[tess(b"x1"), tess(b"x2")], env={"TESSERACT_LANGUAGES": "ind+eng_a-b.c"}),
    "image_tesseract_nonzero": dict(suffix=".png", popen=[tess(b"data", rc=1)], env=LANG_ENV),
    "image_tesseract_timeout": dict(suffix=".png", popen=[FakeProc(b"", wait=[timeout("tesseract", 30), -9])], env=LANG_ENV),
    "image_tesseract_too_large": dict(suffix=".png", popen=[FakeProc(b"x" * 200_001)], env=LANG_ENV),
    "image_tesseract_multi_chunk_too_large": dict(suffix=".png", popen=[FakeProc(b"x" * (16 * 1024 * 13))], env=LANG_ENV),
    "image_tesseract_stdout_none": dict(suffix=".png", popen=[FakeProc(stdout_none=True)], env=LANG_ENV),
    "image_tesseract_missing": dict(suffix=".png", popen=[FileNotFoundError("tesseract")], env=LANG_ENV),
    "image_tesseract_popen_timeout": dict(suffix=".png", popen=[timeout("tesseract", 3)], env=LANG_ENV),
    "image_second_candidate_fails": dict(suffix=".png", popen=[tess(b"ok"), tess(b"", rc=1)], env=LANG_ENV),
    "image_real_png_preprocessed": dict(suffix=".png", real_image=(40, 30), popen=[tess(b"A"), tess(b"B")], env=LANG_ENV),
    "image_real_wide_png_preprocessed": dict(suffix=".png", real_image=(1700, 20), popen=[tess(b"A"), tess(b"B")], env=LANG_ENV),
    "image_real_png_no_pil": dict(suffix=".png", real_image=(40, 30), no_pil=True, popen=[tess(b"A"), tess(b"B")], env=LANG_ENV),
    "image_garbage_png": dict(suffix=".png", content=b"not really a png", popen=[tess(b"A"), tess(b"B")], env=LANG_ENV),
}

CONSTRUCTOR_CASES = ["explicit_existing", "explicit_missing_which_hit", "none_which_hit", "none_which_miss", "empty_string"]


def _result(call):
    try:
        return {"value": repr(call())}
    except BaseException as exc:  # noqa: BLE001
        cause = exc.__cause__
        return {
            "error": f"{type(exc).__name__}: {exc}",
            "cause": None if cause is None else f"{type(cause).__name__}: {cause}",
            "suppress_context": exc.__suppress_context__,
        }


def run(name):
    spec = SCENARIOS[name]
    # Fresh fake processes per run: rebuild scripted objects from the table definition each time.
    import copy
    env = Env(popen=[copy.deepcopy(p) if not isinstance(p, BaseException) else p for p in spec.get("popen", [])],
              run=copy.deepcopy(spec.get("run", {})))
    with tempfile.TemporaryDirectory(prefix="t9root_") as root:
        env.work_root = root
        path = os.path.join(root, "report" + spec.get("suffix", ""))
        if not spec.get("no_file"):
            if spec.get("real_image"):
                from PIL import Image
                Image.new("RGB", spec["real_image"], (200, 200, 200)).save(path, format="PNG")
            else:
                with open(path, "wb") as handle:
                    handle.write(spec.get("content", b"stub"))
        extractor = DocumentExtractor(markitdown_path=sys.executable)
        patches = [
            patch.dict(os.environ, {"PATH": "/usr/bin", "LANG": "id_ID.UTF-8", "LC_ALL": "id_ID.UTF-8",
                                    "GEMINI_API_KEY": "secret", **spec.get("env", {})}),
            patch("subprocess.Popen", env.popen),
            patch("subprocess.run", env.run),
            patch("tempfile.tempdir", root),
        ]
        if spec.get("no_pil"):
            patches.append(patch.dict(sys.modules, {"PIL": None}))
        if spec.get("open_error"):
            real_open = open

            def open_stub(file, mode="r", *a, **k):
                if "rb" in mode and str(file) == path and getattr(open_stub, "armed", False):
                    raise OSError("unreadable")
                return real_open(file, mode, *a, **k)

            patches.append(patch("builtins.open", open_stub))
            open_stub.armed = True
        if "TESSERACT_LANGUAGES" not in spec.get("env", {}):
            patches.append(patch.dict(os.environ, {}, clear=False))
        for p in patches:
            p.start()
        try:
            if "TESSERACT_LANGUAGES" not in spec.get("env", {}):
                os.environ.pop("TESSERACT_LANGUAGES", None)
            result = _result(lambda: extractor.convert_document_to_markdown(path))
        finally:
            for p in reversed(patches):
                p.stop()
        leftover = sorted(n for n in os.listdir(root) if n.startswith("healty"))
    result["events"] = [list(event) for event in env.log]
    result["leftover_work_dirs"] = leftover
    result["unused_popen_items"] = len(env.popen_items)
    return result


def run_constructor(name):
    with tempfile.NamedTemporaryFile() as existing:
        which = {"explicit_existing": None, "explicit_missing_which_hit": "/opt/bin/markitdown",
                 "none_which_hit": "/opt/bin/markitdown", "none_which_miss": None, "empty_string": None}[name]
        arg = {"explicit_existing": existing.name, "explicit_missing_which_hit": "/no/such/path",
               "none_which_hit": None, "none_which_miss": None, "empty_string": ""}[name]
        with patch("shutil.which", return_value=which):
            extractor = DocumentExtractor(arg) if arg is not None else DocumentExtractor()
        return extractor.markitdown_bin.replace(existing.name, "<EXISTING>").replace(os.path.expanduser("~"), "<HOME>")
