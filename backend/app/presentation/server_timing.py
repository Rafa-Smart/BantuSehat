"""Middleware ASGI: tambahkan header Server-Timing (auth, db, app) ke setiap respons HTTP.

ASGI murni (bukan BaseHTTPMiddleware) agar streaming SSE tidak di-buffer.
Isinya hanya label tetap dan angka; lihat app.core.request_timing.
"""
from __future__ import annotations

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.request_timing import reset_request_timing, start_request_timing


class ServerTimingMiddleware:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        timings, token = start_request_timing()

        async def send_with_timing(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.append((b"server-timing", timings.header_value().encode("ascii")))
                message = {**message, "headers": headers}
            await send(message)

        try:
            await self.app(scope, receive, send_with_timing)
        finally:
            reset_request_timing(token)
