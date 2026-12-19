"""Bound multipart request bodies before Starlette parses uploaded files."""

import json
from collections.abc import Iterable
from typing import Any


class RequestBodyLimitMiddleware:
    """Limit bodies for listed paths, or for every path when match_all is set.

    With match_all, paths in exempt_paths/exempt_prefixes are left to their own
    more specific limit middleware.
    """

    def __init__(
        self,
        app: Any,
        *,
        max_body_bytes: int,
        paths: Iterable[str] = (),
        prefixes: Iterable[str] = (),
        match_all: bool = False,
        exempt_paths: Iterable[str] = (),
        exempt_prefixes: Iterable[str] = (),
    ) -> None:
        if max_body_bytes < 1:
            raise ValueError("Batas body request harus positif.")
        self.app = app
        self.max_body_bytes = max_body_bytes
        self.paths = frozenset(paths)
        self.prefixes = tuple(prefixes)
        self.match_all = match_all
        self.exempt_paths = frozenset(exempt_paths)
        self.exempt_prefixes = tuple(exempt_prefixes)

    def _applies_to(self, path: str) -> bool:
        if self.match_all:
            return not (
                path in self.exempt_paths
                or any(path.startswith(prefix) for prefix in self.exempt_prefixes)
            )
        return path in self.paths or any(path.startswith(prefix) for prefix in self.prefixes)

    async def __call__(self, scope: dict, receive: Any, send: Any) -> None:
        path = scope.get("path", "")
        if scope.get("type") != "http" or not self._applies_to(path):
            await self.app(scope, receive, send)
            return

        content_lengths = [
            value
            for name, value in scope.get("headers", ())
            if name.lower() == b"content-length"
        ]
        if len(set(content_lengths)) > 1:
            await self._reject(send)
            return
        content_length = content_lengths[0] if content_lengths else None
        if content_length is not None:
            try:
                value = content_length.decode("ascii")
                if not value.isdigit():
                    raise ValueError("Invalid Content-Length")
                declared_size = int(value)
            except (TypeError, ValueError):
                await self._reject(send)
                return
            if declared_size < 0 or declared_size > self.max_body_bytes:
                await self._reject(send)
                return

        received_size = 0
        response_started = False

        async def bounded_receive() -> dict:
            nonlocal received_size
            message = await receive()
            if message.get("type") == "http.request":
                received_size += len(message.get("body", b""))
                if received_size > self.max_body_bytes:
                    raise _RequestBodyTooLarge
            return message

        async def tracked_send(message: dict) -> None:
            nonlocal response_started
            if message.get("type") == "http.response.start":
                response_started = True
            await send(message)

        try:
            await self.app(scope, bounded_receive, tracked_send)
        except _RequestBodyTooLarge:
            if not response_started:
                await self._reject(send)

    async def _reject(self, send: Any) -> None:
        body = json.dumps(
            {"detail": "Ukuran unggahan melebihi batas yang diizinkan."},
            ensure_ascii=False,
        ).encode("utf-8")
        await send(
            {
                "type": "http.response.start",
                "status": 413,
                "headers": [
                    (b"content-type", b"application/json; charset=utf-8"),
                    (b"content-length", str(len(body)).encode("ascii")),
                ],
            }
        )
        await send({"type": "http.response.body", "body": body})


class _RequestBodyTooLarge(Exception):
    pass
