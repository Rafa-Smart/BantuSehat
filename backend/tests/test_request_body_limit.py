import unittest

import httpx
from fastapi import FastAPI, File, UploadFile

from app.presentation.request_body_limit import RequestBodyLimitMiddleware


class _EchoApp:
    def __init__(self):
        self.calls = 0

    async def __call__(self, scope, receive, send):
        self.calls += 1
        while True:
            message = await receive()
            if message["type"] != "http.request" or not message.get("more_body"):
                break
        await send({"type": "http.response.start", "status": 200, "headers": []})
        await send({"type": "http.response.body", "body": b"ok"})


class RequestBodyLimitMiddlewareTests(unittest.IsolatedAsyncioTestCase):
    async def test_fastapi_multipart_is_rejected_before_upload_handler_runs(self):
        app = FastAPI()
        calls = 0

        @app.post("/upload")
        async def upload(file: UploadFile = File(...)):
            nonlocal calls
            calls += 1
            return {"filename": file.filename}

        app.add_middleware(
            RequestBodyLimitMiddleware,
            max_body_bytes=64,
            paths={"/upload"},
        )
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://test",
        ) as client:
            response = await client.post(
                "/upload",
                files={"file": ("report.pdf", b"x" * 256, "application/pdf")},
            )

        self.assertEqual(response.status_code, 413)
        self.assertEqual(calls, 0)

    async def _invoke(self, middleware, scope, messages):
        received = iter(messages)
        sent = []

        async def receive():
            return next(received)

        async def send(message):
            sent.append(message)

        await middleware(scope, receive, send)
        return sent

    def _scope(self, path, headers=()):
        return {"type": "http", "method": "POST", "path": path, "headers": list(headers)}

    async def test_declared_oversized_multipart_is_rejected_before_body_read(self):
        app = _EchoApp()
        middleware = RequestBodyLimitMiddleware(
            app, max_body_bytes=10, paths={"/upload"}
        )
        sent = await self._invoke(
            middleware,
            self._scope("/upload", [(b"content-length", b"11")]),
            [],
        )

        self.assertEqual(sent[0]["status"], 413)
        self.assertEqual(app.calls, 0)

    async def test_streamed_body_without_content_length_is_bounded(self):
        app = _EchoApp()
        middleware = RequestBodyLimitMiddleware(
            app, max_body_bytes=4, paths={"/upload"}
        )
        sent = await self._invoke(
            middleware,
            self._scope("/upload"),
            [
                {"type": "http.request", "body": b"123", "more_body": True},
                {"type": "http.request", "body": b"45", "more_body": False},
            ],
        )

        self.assertEqual(sent[0]["status"], 413)
        self.assertEqual(app.calls, 1)

    async def test_non_upload_paths_are_not_limited_by_upload_policy(self):
        app = _EchoApp()
        middleware = RequestBodyLimitMiddleware(
            app, max_body_bytes=1, paths={"/upload"}
        )
        sent = await self._invoke(
            middleware,
            self._scope("/api/v1/triage/chat", [(b"content-length", b"100")]),
            [{"type": "http.request", "body": b"x" * 100, "more_body": False}],
        )

        self.assertEqual(sent[0]["status"], 200)
        self.assertEqual(app.calls, 1)

    async def test_dynamic_community_photo_path_is_limited(self):
        app = _EchoApp()
        middleware = RequestBodyLimitMiddleware(
            app, max_body_bytes=4, paths=set(), prefixes={"/api/v1/community/posts/"}
        )
        sent = await self._invoke(
            middleware,
            self._scope("/api/v1/community/posts/123/photo", [(b"content-length", b"5")]),
            [],
        )
        self.assertEqual(sent[0]["status"], 413)
        self.assertEqual(app.calls, 0)

    async def test_content_length_must_be_numeric(self):
        app = _EchoApp()
        middleware = RequestBodyLimitMiddleware(
            app, max_body_bytes=10, paths={"/upload"}
        )
        sent = await self._invoke(
            middleware,
            self._scope("/upload", [(b"content-length", b"unknown")]),
            [],
        )

        self.assertEqual(sent[0]["status"], 413)
        self.assertEqual(app.calls, 0)

    async def test_conflicting_content_length_headers_are_rejected(self):
        app = _EchoApp()
        middleware = RequestBodyLimitMiddleware(
            app, max_body_bytes=10, paths={"/upload"}
        )
        sent = await self._invoke(
            middleware,
            self._scope(
                "/upload",
                [(b"content-length", b"1"), (b"content-length", b"100")],
            ),
            [],
        )

        self.assertEqual(sent[0]["status"], 413)
        self.assertEqual(app.calls, 0)


if __name__ == "__main__":
    unittest.main()
