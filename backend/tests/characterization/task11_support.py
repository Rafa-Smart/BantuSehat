"""Shared helpers for the Task 11 characterization harnesses (notifications, SOS, community).

Time is frozen by replacing the `datetime` name (and `uuid4`) in every loaded `app.*` module, so the
freeze keeps working after code moves into new modules. `secrets.token_hex` and `uuid.uuid4` are
patched on the stdlib modules themselves (the code calls them through the module). The process time
zone is pinned to Asia/Jakarta while a scenario runs because the SOS message uses `astimezone()`.
"""

import asyncio
import contextlib
import copy
import dataclasses
import itertools
import os
import secrets
import sys
import time
import uuid
from datetime import date, datetime as _real_datetime, timezone
from unittest.mock import patch

FROZEN_NOW = _real_datetime(2026, 12, 11, 16, 58, 30, tzinfo=timezone.utc)  # 23:58:30 WIB


class FrozenDatetime(_real_datetime):
    """`now()` is frozen; every other constructor returns a real datetime (stable reprs)."""

    fromisoformat = staticmethod(_real_datetime.fromisoformat)
    combine = staticmethod(_real_datetime.combine)
    strptime = staticmethod(_real_datetime.strptime)

    @classmethod
    def now(cls, tz=None):
        return FROZEN_NOW.replace(tzinfo=None) if tz is None else FROZEN_NOW.astimezone(tz)


@contextlib.contextmanager
def frozen(now=None):
    global FROZEN_NOW
    saved_now = FROZEN_NOW
    if now is not None:
        FROZEN_NOW = now
    counter = itertools.count(1)
    tokens = itertools.count(1)

    def fake_uuid4():
        return uuid.UUID(int=0xABC0000 + next(counter))

    def fake_token_hex(n=32):
        return f"tok{next(tokens):0{2 * n - 3}d}"

    stack = contextlib.ExitStack()
    for name, module in list(sys.modules.items()):
        if not name.startswith("app.") or module is None:
            continue
        if getattr(module, "datetime", None) is _real_datetime:
            stack.enter_context(patch.object(module, "datetime", FrozenDatetime))
        if getattr(module, "uuid4", None) is uuid.uuid4:
            stack.enter_context(patch.object(module, "uuid4", fake_uuid4))
    stack.enter_context(patch.object(uuid, "uuid4", fake_uuid4))
    stack.enter_context(patch.object(secrets, "token_hex", fake_token_hex))
    old_tz = os.environ.get("TZ")
    os.environ["TZ"] = "Asia/Jakarta"
    time.tzset()
    try:
        with stack:
            yield
    finally:
        FROZEN_NOW = saved_now
        if old_tz is None:
            os.environ.pop("TZ", None)
        else:
            os.environ["TZ"] = old_tz
        time.tzset()


def ser(value):
    """JSON-safe, order-preserving rendering; non-JSON objects are pinned through repr."""
    if isinstance(value, dict):
        return {str(k): ser(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [ser(v) for v in value]
    if isinstance(value, set):
        return {"__set__": sorted(repr(v) for v in value)}
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, (date, _real_datetime)) or dataclasses.is_dataclass(value):
        return {"__repr__": repr(value)}
    return {"__repr__": repr(value)}


def exc_info(exc):
    out = {"raises": f"{type(exc).__module__}.{type(exc).__qualname__}", "message": str(exc)}
    for attr in ("status_code", "code", "detail"):
        if hasattr(exc, attr):
            out[attr] = ser(getattr(exc, attr))
    return out


class Recorder:
    def __init__(self):
        self.calls = []

    def log(self, who, method, *args, **kwargs):
        self.calls.append([who, method, ser(copy.deepcopy(list(args))), ser(copy.deepcopy(kwargs))])


def run(coro_factory, recorder, now=None):
    """Run one scenario under frozen time; return result-or-error plus every recorded call."""
    with frozen(now):
        try:
            result = {"result": ser(asyncio.run(coro_factory()))}
        except Exception as exc:  # noqa: BLE001 - errors are part of the pinned behavior
            result = exc_info(exc)
    result["calls"] = recorder.calls
    return result
