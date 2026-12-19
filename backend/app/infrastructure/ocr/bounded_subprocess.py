"""Run a child process with a bounded stdout buffer (shared by markitdown and tesseract)."""

import os
import subprocess
import threading
from dataclasses import dataclass
from typing import Callable, Optional

from app.core.errors import ThirdPartyServiceError

try:
    import resource
except ImportError:  # pragma: no cover - resource limits are POSIX-only
    resource = None

MAX_EXTRACTED_MARKDOWN_BYTES = 200_000
# A zip bomb expands in the child, not in the backend. Cap its address space so a
# crafted Office or image file cannot take the whole worker down with it.
MAX_CHILD_ADDRESS_SPACE_BYTES = 2 * 1024 * 1024 * 1024
MAX_CHILD_CPU_SECONDS = 120


def _child_limits_preexec() -> None:
    """Runs in the forked child before exec: apply memory and CPU ceilings."""
    if resource is None:
        return
    resource.setrlimit(resource.RLIMIT_AS, (MAX_CHILD_ADDRESS_SPACE_BYTES, MAX_CHILD_ADDRESS_SPACE_BYTES))
    resource.setrlimit(resource.RLIMIT_CPU, (MAX_CHILD_CPU_SECONDS, MAX_CHILD_CPU_SECONDS))


def build_child_env() -> dict:
    """Minimal environment for child processes: no backend secrets are inherited."""
    return {
        "PATH": os.environ.get("PATH", ""),
        "LANG": os.environ.get("LANG", "C.UTF-8"),
        "LC_ALL": os.environ.get("LC_ALL", "C.UTF-8"),
    }


@dataclass
class BoundedCapture:
    return_code: int
    output: bytes
    too_large: bool


def run_bounded_capture(
    command: list,
    child_env: dict,
    *,
    chunk_size: int,
    timeout: int,
    timeout_message: str,
    missing_stdout_message: str,
) -> BoundedCapture:
    """Run ``command``; kill it as soon as stdout exceeds MAX_EXTRACTED_MARKDOWN_BYTES."""
    process = subprocess.Popen(
        command,
        stdout=subprocess.PIPE,
        stderr=subprocess.DEVNULL,
        env=child_env,
        preexec_fn=_child_limits_preexec if resource is not None else None,
    )
    if process.stdout is None:
        process.kill()
        raise ThirdPartyServiceError(missing_stdout_message)
    output = bytearray()
    output_too_large = threading.Event()

    def collect_bounded_output() -> None:
        while True:
            chunk = process.stdout.read(chunk_size)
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
        return_code = process.wait(timeout=timeout)
    except subprocess.TimeoutExpired as exc:
        process.kill()
        process.wait()
        reader.join()
        process.stdout.close()
        raise ThirdPartyServiceError(timeout_message) from exc
    reader.join()
    process.stdout.close()
    return BoundedCapture(return_code, bytes(output), output_too_large.is_set())
