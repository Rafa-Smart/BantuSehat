"""Small metrics for source-grounded retrieval; does not score clinical answers."""

from collections.abc import Iterable, Mapping
from urllib.parse import urlparse


def _parse_https_url(url: str):
    value = str(url).strip()
    if not value or any(char.isspace() for char in value):
        return None
    try:
        parsed = urlparse(value)
        host = parsed.hostname or ""
        port = parsed.port
    except ValueError:
        return None
    if (
        parsed.scheme.lower() != "https"
        or not host
        or any(char.isspace() for char in host)
        or parsed.username is not None
        or parsed.password is not None
        or port not in (None, 443)
    ):
        return None
    return parsed


def _canonical_url(url: str) -> str | None:
    parsed = _parse_https_url(url)
    if parsed is None:
        return None
    host = (parsed.hostname or "").lower().rstrip(".")
    return f"https://{host}{parsed.path.rstrip('/')}"


def _is_valid_https_url(url: str) -> bool:
    return _parse_https_url(url) is not None


def score_retrieval_case(
    expected_source_urls: Iterable[str], retrieved_chunks: Iterable[Mapping], k: int = 5
) -> dict:
    """Return per-query source recall, hit@k, and reciprocal rank."""
    if k < 1:
        raise ValueError("k harus minimal 1.")
    expected = set()
    for url in expected_source_urls:
        if not _is_valid_https_url(str(url)):
            raise ValueError("expected_source_urls harus berisi URL HTTPS yang valid.")
        expected.add(_canonical_url(str(url)))
    if not expected:
        raise ValueError("Kasus evaluasi harus mencantumkan expected_source_urls.")
    chunks = list(retrieved_chunks)
    top_chunks = chunks[:k]
    retrieved_urls = [
        _canonical_url(str(chunk.get("source_url", ""))) for chunk in top_chunks
    ]
    found = expected.intersection(retrieved_urls)
    first_rank = next((rank for rank, url in enumerate(retrieved_urls, 1) if url in expected), None)
    return {
        "expected_source_count": len(expected),
        "retrieved_expected_source_count": len(found),
        "recall_at_k": len(found) / len(expected),
        "hit_at_k": bool(found),
        "reciprocal_rank": (1 / first_rank) if first_rank is not None else 0.0,
        "first_relevant_rank": first_rank,
        "retrieved_chunk_count": len(top_chunks),
        "invalid_source_url_count": sum(
            not _is_valid_https_url(str(chunk.get("source_url", "")))
            for chunk in top_chunks
        ),
    }


def aggregate_retrieval_scores(scores: Iterable[Mapping]) -> dict:
    scores = list(scores)
    if not scores:
        raise ValueError("Tidak ada kasus retrieval untuk dihitung.")
    count = len(scores)
    return {
        "case_count": count,
        "hit_rate_at_k": sum(bool(score["hit_at_k"]) for score in scores) / count,
        "mean_recall_at_k": sum(float(score["recall_at_k"]) for score in scores) / count,
        "mean_reciprocal_rank": sum(float(score["reciprocal_rank"]) for score in scores) / count,
        "invalid_source_url_count": sum(int(score["invalid_source_url_count"]) for score in scores),
    }
