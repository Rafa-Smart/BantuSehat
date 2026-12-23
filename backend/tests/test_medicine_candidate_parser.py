import unittest

from app.infrastructure.ai.medicine_candidate_parser import parse_candidate_json


class TestCandidateParser(unittest.TestCase):
    def test_parses_fenced_json(self):
        text = '```json\n{"candidates":[{"ingredient":"antasida","chunk_id":"c1","quote":"antasida dapat meredakan","rationale":"r"}]}\n```'
        items = parse_candidate_json(text)
        self.assertEqual([c.ingredient for c in items], ["antasida"])

    def test_invalid_shapes_fail_closed_to_empty(self):
        for bad in ["bukan json", "[]", '{"candidates":"x"}', '{"candidates":[{"ingredient":1}]}', None]:
            self.assertEqual(parse_candidate_json(bad), [], bad)

    def test_items_missing_required_fields_are_skipped(self):
        text = '{"candidates":[{"ingredient":"a","chunk_id":"","quote":"q","rationale":"r"},{"ingredient":"b","chunk_id":"c","quote":"q","rationale":"r"}]}'
        self.assertEqual([c.ingredient for c in parse_candidate_json(text)], ["b"])
