import json
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT / "scripts"))
from app.application.rag_evaluation import aggregate_retrieval_scores, score_retrieval_case
from evaluate_rag_retrieval import load_manifest


class RagEvaluationTests(unittest.TestCase):
    def test_metrics_canonicalize_urls_and_measure_rank(self):
        score = score_retrieval_case(
            ["https://example.org/guide/"],
            [{"source_url": "http://bad.example/x"}, {"source_url": "https://EXAMPLE.org/guide"}], k=2,
        )
        self.assertEqual(score["recall_at_k"], 1.0)
        self.assertEqual(score["reciprocal_rank"], 0.5)
        self.assertEqual(score["invalid_source_url_count"], 1)

    def test_aggregate_and_empty_validation(self):
        scores = [score_retrieval_case(["https://a.test"], [{"source_url": "https://a.test"}])]
        aggregate = aggregate_retrieval_scores(scores)
        self.assertEqual(aggregate["hit_rate_at_k"], 1.0)
        with self.assertRaises(ValueError):
            aggregate_retrieval_scores([])

    def test_rejects_invalid_expected_sources_and_never_hits_invalid_retrieved_urls(self):
        for source in (
            "http://example.org/guide",
            "https://user@example.org/guide",
            "https://example.org:444/guide",
            "https://example.org bad/guide",
        ):
            with self.subTest(source=source), self.assertRaises(ValueError):
                score_retrieval_case([source], [], k=1)

        score = score_retrieval_case(
            ["https://example.org/guide"],
            [{"source_url": "https://user@example.org/guide"}],
            k=1,
        )
        self.assertFalse(score["hit_at_k"])
        self.assertEqual(score["invalid_source_url_count"], 1)

    def test_manifest_rejects_patient_fields(self):
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "cases.jsonl"
            path.write_text(json.dumps({"case_id": "x", "query": "synthetic query", "expected_source_urls": ["https://a.test"], "patient_id": "123"}))
            with self.assertRaises(ValueError):
                load_manifest(path)

    def test_manifest_rejects_invalid_sources_nontext_queries_and_duplicate_ids(self):
        invalid_cases = [
            {"case_id": "x", "query": "synthetic query", "expected_source_urls": ["http://example.org"]},
            {"case_id": "x", "query": {"text": "synthetic query"}, "expected_source_urls": ["https://example.org"]},
            {"case_id": "x", "query": "synthetic query", "expected_source_urls": ["https://example.org"]},
            {"case_id": "x", "query": "another query", "expected_source_urls": ["https://example.org"]},
        ]
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "cases.jsonl"
            for cases in (invalid_cases[:1], invalid_cases[1:2], invalid_cases[2:]):
                path.write_text("\n".join(json.dumps(case) for case in cases))
                with self.subTest(cases=cases), self.assertRaises(ValueError):
                    load_manifest(path)


if __name__ == "__main__":
    unittest.main()
