#!/usr/bin/env python3
"""Evaluate source retrieval against a clinician-reviewed JSONL manifest.

No answer generation is performed. Queries must be synthetic or de-identified.
"""
import argparse
import asyncio
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.application.rag_evaluation import (
    _is_valid_https_url,
    aggregate_retrieval_scores,
    score_retrieval_case,
)
from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.infrastructure.ai.gemini_clinical_service import GeminiClinicalService
from app.infrastructure.database.supabase_client import SupabaseClient
from app.infrastructure.database.supabase_knowledge_repository import SupabaseKnowledgeRepository


def load_manifest(path: Path) -> list[dict]:
    cases = []
    seen_ids = set()
    for line_number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        try:
            case = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"JSONL tidak valid pada baris {line_number}.") from exc
        if (
            not isinstance(case, dict)
            or not isinstance(case.get("case_id"), str)
            or not case["case_id"].strip()
        ):
            raise ValueError(f"case_id wajib diisi pada baris {line_number}.")
        case_id = case["case_id"].strip()
        if case_id in seen_ids:
            raise ValueError(f"case_id duplikat pada baris {line_number}.")
        seen_ids.add(case_id)
        query = case.get("query")
        sources = case.get("expected_source_urls")
        if (
            not isinstance(query, str)
            or not 5 <= len(query.strip()) <= 1000
            or not isinstance(sources, list)
            or not sources
            or any(
                not isinstance(url, str) or not _is_valid_https_url(url)
                for url in sources
            )
        ):
            raise ValueError(f"query atau expected_source_urls tidak valid pada baris {line_number}.")
        if "patient" in case or "patient_id" in case or "raw_record" in case:
            raise ValueError(f"Jangan sertakan data pasien pada baris {line_number}.")
        case["case_id"] = case_id
        case["query"] = query.strip()
        cases.append(case)
    if not cases:
        raise ValueError("Manifest evaluasi kosong.")
    return cases


async def evaluate(manifest: list[dict], top_k: int, threshold: float) -> dict:
    settings = get_settings()
    supabase = SupabaseClient()
    if not supabase.is_configured:
        raise ThirdPartyServiceError("SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY harus dikonfigurasi.")
    ai = GeminiClinicalService()
    if not ai.api_key:
        raise ThirdPartyServiceError("GEMINI_API_KEY harus dikonfigurasi.")
    repository = SupabaseKnowledgeRepository(supabase)

    results = []
    for case in manifest:
        embedding = await asyncio.to_thread(ai.generate_embedding, case["query"])
        chunks = await repository.match_guidelines(
            query_embedding=embedding,
            match_threshold=threshold,
            match_count=top_k,
            filter_topic=case.get("filter_topic"),
        )
        metrics = score_retrieval_case(case["expected_source_urls"], [
            {"source_url": chunk.source_url} for chunk in chunks
        ], k=top_k)
        results.append({"case_id": case["case_id"], **metrics})
    return {
        "evaluation_type": "retrieval_only",
        "threshold": threshold,
        "top_k": top_k,
        "embedding_model": ai.embed_model,
        "aggregate": aggregate_retrieval_scores(results),
        "cases": results,
        "limitations": [
            "Skor mengukur retrieval sumber, bukan akurasi jawaban klinis.",
            "Manifest harus berisi pertanyaan sintetis/de-identifikasi dan sumber yang ditelaah klinisi.",
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--manifest", type=Path, required=True, help="JSONL yang ditelaah klinisi")
    parser.add_argument("--output", type=Path, required=True, help="Path laporan JSON")
    parser.add_argument("--top-k", type=int, default=5)
    parser.add_argument("--threshold", type=float, default=0.65)
    args = parser.parse_args()
    if args.top_k < 1 or not 0 <= args.threshold <= 1:
        parser.error("top-k harus >= 1 dan threshold harus pada rentang 0..1")
    report = asyncio.run(evaluate(load_manifest(args.manifest), args.top_k, args.threshold))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report["aggregate"], ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
