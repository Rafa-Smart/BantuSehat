"""Mencatat jejak scan ke log server: nama langkah dan statusnya saja, tanpa detail klinis."""

from __future__ import annotations

import logging

from app.domain.services.scan_trace import ScanTrace


def emit_scan_trace(logger: logging.Logger, trace: ScanTrace, record_id: str | None) -> None:
    for step in trace.steps:
        logger.info(
            "scan_step kind=%s no=%d name=%s status=%s record=%s",
            trace.kind, step.index, step.name, step.status, record_id or "-",
        )
