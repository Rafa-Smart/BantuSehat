import asyncio
import unittest

from app.application.use_cases.suggest_medical_terms import (
    SuggestMedicalTermsUseCase,
    to_filter_safe_query,
)


class RecordingGateway:
    is_configured = True

    def __init__(self):
        self.calls = []

    async def get(self, table, params=None):
        self.calls.append((table, params))
        return [{"name": "Paracetamol", "generic_name": "Acetaminophen"}]


class FilterSafeQueryTests(unittest.TestCase):
    def test_filter_syntax_characters_are_removed(self):
        hostile = "x*),id.not.is.null,name.ilike.*(y"
        safe = to_filter_safe_query(hostile)

        for forbidden in ",()*.:\"'":
            self.assertNotIn(forbidden, safe)

    def test_letters_digits_spaces_and_hyphens_survive(self):
        self.assertEqual(to_filter_safe_query("  Vitamin   B-12 "), "Vitamin B-12")


class MedicineSuggestionTests(unittest.TestCase):
    def test_hostile_query_cannot_add_postgrest_filters(self):
        gateway = RecordingGateway()
        use_case = SuggestMedicalTermsUseCase(supabase_client=gateway)

        asyncio.run(use_case.suggest("medication", "x*),id.not.is.null,name.ilike.*(y"))

        (_, params), = gateway.calls
        self.assertEqual(params["or"].count(","), 1)
        self.assertEqual(params["or"].count("("), 1)
        self.assertNotIn("id.not.is.null", params["or"])

    def test_query_that_is_empty_after_cleaning_skips_the_database(self):
        gateway = RecordingGateway()
        use_case = SuggestMedicalTermsUseCase(supabase_client=gateway)

        asyncio.run(use_case.suggest("medication", "*,()"))

        self.assertEqual(gateway.calls, [])


if __name__ == "__main__":
    unittest.main()
