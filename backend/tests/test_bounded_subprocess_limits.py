import sys
import unittest

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.ocr.bounded_subprocess import (
    MAX_CHILD_ADDRESS_SPACE_BYTES,
    build_child_env,
    run_bounded_capture,
)


def _python(code: str) -> list:
    return [sys.executable, "-c", code]


class ChildResourceLimitTests(unittest.TestCase):
    def test_small_child_still_returns_its_output(self):
        capture = run_bounded_capture(
            _python("print('hasil ok')"),
            build_child_env(),
            chunk_size=1024,
            timeout=30,
            timeout_message="timeout",
            missing_stdout_message="no stdout",
        )
        self.assertEqual(capture.return_code, 0)
        self.assertIn(b"hasil ok", capture.output)

    def test_child_allocating_beyond_the_ceiling_is_stopped(self):
        if MAX_CHILD_ADDRESS_SPACE_BYTES <= 0:
            self.skipTest("no ceiling configured")
        grow = (
            "import sys\n"
            "chunks=[]\n"
            "try:\n"
            f"    while True: chunks.append(bytearray(64*1024*1024))\n"
            "except MemoryError:\n"
            "    print('capped'); sys.exit(3)\n"
        )
        capture = run_bounded_capture(
            _python(grow),
            build_child_env(),
            chunk_size=1024,
            timeout=60,
            timeout_message="timeout",
            missing_stdout_message="no stdout",
        )
        # The child reports MemoryError as exit code 3 instead of growing without bound.
        self.assertEqual(capture.return_code, 3)
        self.assertIn(b"capped", capture.output)

    def test_oversized_output_still_trips_the_output_bound(self):
        capture = run_bounded_capture(
            _python("import sys\nsys.stdout.write('x'*400000)"),
            build_child_env(),
            chunk_size=4096,
            timeout=30,
            timeout_message="timeout",
            missing_stdout_message="no stdout",
        )
        self.assertTrue(capture.too_large)


if __name__ == "__main__":
    unittest.main()
