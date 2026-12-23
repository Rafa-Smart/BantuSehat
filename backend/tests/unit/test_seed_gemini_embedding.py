import io
import json
import sys
import urllib.error
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "scripts"))
import gemini_embedding as ge  # noqa: E402


class Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False


def vec(n=768):
    return Resp(json.dumps({"embedding": {"values": [0.1] * n}}).encode())


def err(code):
    return urllib.error.HTTPError("u", code, "e", {}, io.BytesIO(b""))


def run(script, keys="k1,k2"):
    calls = []

    def fake(req, timeout=None):
        calls.append(req.get_header("X-goog-api-key"))
        item = script[min(len(calls) - 1, len(script) - 1)]
        if isinstance(item, Exception):
            raise item
        return item

    with patch("urllib.request.urlopen", fake):
        return ge.embed("teks", keys, sleep=lambda s: None), calls


def test_split_keys_dedupes_and_accepts_newlines():
    assert ge.split_keys(" a,b\n a ,c,") == ["a", "b", "c"]


def test_rotates_to_second_key_on_429():
    out, calls = run([err(429), vec()])
    assert len(out) == 768 and calls == ["k1", "k2"]


def test_rejected_key_is_not_retried_in_later_rounds():
    out, calls = run([err(403), err(429), err(429), err(429), vec()])
    assert out == [] and calls.count("k1") == 1


def test_wrong_dimension_or_garbage_returns_empty():
    assert run([vec(10)])[0] == []
    assert run([Resp(b'{"embedding":{"values":[true]}}')])[0] == []


def test_non_retryable_error_stops_immediately():
    out, calls = run([err(404)])
    assert out == [] and calls == ["k1"]
