import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

from rag_seed_contract import validate_knowledge_dataset


class NonCancerRagDatasetTests(unittest.TestCase):
    def test_manifest_is_large_valid_and_separates_non_cancer_from_wound_topics(self):
        path = ROOT / "data" / "seed_non_cancer_skin_wound_knowledge.json"
        chunks = json.loads(path.read_text(encoding="utf-8"))
        validate_knowledge_dataset(chunks)

        self.assertGreaterEqual(len(chunks), 25)
        topics = {item["topic_category"] for item in chunks}
        self.assertEqual(topics, {"kulit_non_kanker_phc", "tatalaksana_luka_kemenkes"})
        self.assertTrue(all(item.get("license") for item in chunks))
        joined_names = " ".join(item["disease_name"].lower() for item in chunks)
        for required in ("dermatitis", "skabies", "tinea", "impetigo", "abrasi", "luka bakar"):
            self.assertIn(required, joined_names)


if __name__ == "__main__":
    unittest.main()
