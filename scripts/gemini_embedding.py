"""Embedding Gemini 768-D untuk semua skrip seed (satu implementasi, menggantikan tujuh salinan).

``api_key`` boleh berisi beberapa kunci dipisah koma/baris: bila satu kena batas (429) atau ditolak,
kunci berikutnya dicoba. Gagal total mengembalikan ``[]`` (pemanggil melewati chunk itu).
"""
import json
import math
import time
import urllib.error
import urllib.request

ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:embedContent"
DIMENSIONS = 768
RETRY_STATUSES = {429, 500, 503}
REJECTED_STATUSES = {400, 401, 403}


def split_keys(raw):
    seen = []
    for part in (raw or "").replace("\n", ",").split(","):
        part = part.strip()
        if part and part not in seen:
            seen.append(part)
    return seen


def valid_vector(values):
    return (
        isinstance(values, list) and len(values) == DIMENSIONS
        and all(isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v) for v in values)
    )


def _request(text, key, model):
    payload = {"content": {"parts": [{"text": text}]}, "outputDimensionality": DIMENSIONS}
    return urllib.request.Request(
        ENDPOINT.format(model=model), data=json.dumps(payload).encode("utf-8"), method="POST",
        headers={"Content-Type": "application/json", "x-goog-api-key": key})


def embed(text, api_keys, model="gemini-embedding-001", rounds=3, timeout=20, sleep=time.sleep):
    keys = split_keys(api_keys)
    dead = set()
    for round_no in range(rounds):
        limited = False
        for key in keys:
            if key in dead:
                continue
            try:
                with urllib.request.urlopen(_request(text, key, model), timeout=timeout) as resp:
                    values = json.loads(resp.read().decode("utf-8")).get("embedding", {}).get("values", [])
                return values if valid_vector(values) else []
            except urllib.error.HTTPError as exc:
                if exc.code in REJECTED_STATUSES:
                    dead.add(key)
                    print(f"   [Gemini] kunci ditolak (HTTP {exc.code}); mencoba kunci lain.")
                elif exc.code in RETRY_STATUSES:
                    limited = True
                    print(f"   [Gemini] HTTP {exc.code}; mencoba kunci lain / jeda (putaran {round_no + 1}/{rounds}).")
                else:
                    print(f"   [Error Gemini] HTTP {exc.code}; detail disembunyikan.")
                    return []
            except Exception as exc:
                limited = True
                print(f"   [Exception] {type(exc).__name__}; detail disembunyikan.")
        if not limited:
            break
        sleep(3 * (round_no + 1))
    return []
