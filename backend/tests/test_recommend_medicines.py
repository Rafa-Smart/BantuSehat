"""Rekomendasi obat (B2): gerbang darurat, kutipan harus ada di bukti, produk BPOM berlaku, tanpa dosis."""

import dataclasses
import unittest
from datetime import date, timedelta

from app.application.dtos.medicine_dtos import MedicineItemDTO, MedicineSearchOutput
from app.application.use_cases.recommend_medicines import RecommendMedicinesUseCase
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.domain.entities.medicine_recommendation import MedicineCandidate
from app.domain.services.medicine_recommendation_rules import MAX_RECOMMENDATIONS, quote_in_chunk, select_grounded

CHUNK_TEXT = (
    "Pada dispepsia fungsional, antasida dan penghambat pompa proton dapat meredakan keluhan nyeri ulu hati. "
    "Pemilihan obat harus sesuai kondisi pasien."
)
FUTURE = (date.today() + timedelta(days=400)).isoformat()
PAST = (date.today() - timedelta(days=1)).isoformat()


def _chunk(chunk_id: str = "c1", text: str = CHUNK_TEXT) -> MedicalKnowledgeChunk:
    return MedicalKnowledgeChunk(
        id=chunk_id, disease_name="Dispepsia", icd_10_code="K30", topic_category="digestive",
        content_chunk=text, source_title="KMK 1186/2022", source_chapter="Dispepsia", page_number=12,
        source_url="https://kemkes.go.id/kmk-1186", similarity=0.9,
    )


def _product(generic: str, ref: str, expires: str = FUTURE, rx: bool = False) -> MedicineItemDTO:
    return MedicineItemDTO(
        id=None, generic_name=generic, brand_names=[], drug_class="", indication="", standard_dosage="",
        warnings=None, can_purchase_online=False, online_search_query=None, is_prescription_required=rx,
        source_url=f"https://cekbpom.pom.go.id/produk/{ref}/05/detail", registration_expires_at=expires,
    )


class _FakeKnowledge:
    def __init__(self, chunks):
        self._chunks = chunks
        self.calls = 0

    async def match_guidelines(self, query_embedding, match_threshold=0.4, match_count=4, filter_topic=None):
        self.calls += 1
        return list(self._chunks)


class _FakeAI:
    def __init__(self):
        self.embeds = 0

    def generate_embedding(self, text):
        self.embeds += 1
        return [0.1, 0.2]


class _FakeExtractor:
    def __init__(self, candidates):
        self._candidates = candidates

    async def extract(self, question, evidence):
        return list(self._candidates)


class _FakeCatalog:
    def __init__(self, items_by_term, fail=False):
        self._items = items_by_term
        self._fail = fail

    async def execute(self, inp):
        if self._fail:
            raise ThirdPartyServiceError("cekbpom", "timeout")
        items = self._items.get(inp.query, [])
        return MedicineSearchOutput(query=inp.query, total_found=len(items), items=list(items))


QUESTION = "perut terasa nyeri ulu hati setelah makan, obat apa yang bisa membantu?"
QUOTE = "antasida dan penghambat pompa proton dapat meredakan keluhan nyeri ulu hati"


def _use_case(candidates, items_by_term, chunks=None, ai=None, knowledge=None, fail_catalog=False):
    return RecommendMedicinesUseCase(
        knowledge_repo=knowledge or _FakeKnowledge(chunks if chunks is not None else [_chunk()]),
        ai_service=ai or _FakeAI(),
        extractor=_FakeExtractor(candidates),
        medicine_search=_FakeCatalog(items_by_term, fail=fail_catalog),
    )


class TestGroundingRules(unittest.TestCase):
    def test_quote_must_appear_in_chunk_ignoring_case_and_spacing(self):
        self.assertTrue(quote_in_chunk("ANTASIDA   dan penghambat pompa proton", _chunk()))
        self.assertFalse(quote_in_chunk("parasetamol menurunkan demam pada orang dewasa", _chunk()))

    def test_short_quote_is_rejected(self):
        self.assertFalse(quote_in_chunk("antasida", _chunk()))

    def test_select_grounded_drops_unknown_chunk_and_duplicates_and_caps(self):
        chunks = {"c1": _chunk("c1")}
        good = MedicineCandidate("antasida", "c1", QUOTE, "r")
        ungrounded = MedicineCandidate("omeprazol", "zz", QUOTE, "r")
        forged = MedicineCandidate("omeprazol", "c1", "kalimat yang tidak ada di bukti sama sekali", "r")
        duplicate = MedicineCandidate("Antasida", "c1", QUOTE, "r")
        kept = select_grounded([ungrounded, forged, good, duplicate], chunks)
        self.assertEqual([c.ingredient for c in kept], ["antasida"])
        many = [MedicineCandidate(f"zat{i}", "c1", QUOTE, "r") for i in range(MAX_RECOMMENDATIONS + 2)]
        self.assertEqual(len(select_grounded(many, chunks)), MAX_RECOMMENDATIONS)


class TestRecommendMedicinesUseCase(unittest.IsolatedAsyncioTestCase):
    async def test_red_flag_blocks_before_any_retrieval(self):
        knowledge = _FakeKnowledge([_chunk()])
        ai = _FakeAI()
        out = await _use_case([], {}, knowledge=knowledge, ai=ai).execute("nyeri dada menjalar ke lengan dan sesak napas")
        self.assertEqual(out.status, "blocked")
        self.assertEqual(out.recommendations, [])
        self.assertEqual(knowledge.calls, 0)
        self.assertEqual(ai.embeds, 0)

    async def test_no_evidence_returns_empty_without_extraction(self):
        out = await _use_case([MedicineCandidate("antasida", "c1", QUOTE, "r")], {"antasida": [_product("Antasida", "EREG1000000001")]}, chunks=[]).execute(QUESTION)
        self.assertEqual(out.status, "no_evidence")

    async def test_grounded_candidate_with_registered_product_is_recommended_without_dosage(self):
        cand = MedicineCandidate("antasida", "c1", QUOTE, "Membantu meredakan keluhan lambung.")
        items = {"antasida": [_product("Antasida", "EREG10019512600019")]}
        out = await _use_case([cand], items).execute(QUESTION)
        self.assertEqual(out.status, "ok")
        rec = out.recommendations[0]
        self.assertEqual(rec.matched_name, "Antasida")
        self.assertEqual(rec.evidence_source_title, "KMK 1186/2022")
        self.assertEqual(rec.products[0].bpom_ref, "EREG10019512600019.05")
        field_names = {f.name for f in dataclasses.fields(rec)}
        self.assertFalse({n for n in field_names if "dos" in n or "aturan" in n})

    async def test_ungrounded_candidate_is_never_recommended(self):
        cand = MedicineCandidate("omeprazol", "c1", "kalimat karangan model yang tidak ada di sumber", "r")
        out = await _use_case([cand], {"omeprazole": [_product("Omeprazole", "EREG1000000002")]}).execute(QUESTION)
        self.assertEqual(out.recommendations, [])

    async def test_medicine_without_valid_registration_is_dropped(self):
        cand = MedicineCandidate("antasida", "c1", QUOTE, "r")
        expired = {"antasida": [_product("Antasida", "EREG1000000003", expires=PAST)]}
        out = await _use_case([cand], expired).execute(QUESTION)
        self.assertEqual(out.status, "ok")
        self.assertEqual(out.recommendations, [])

    async def test_prescription_medicine_is_flagged_as_information_only(self):
        cand = MedicineCandidate("antasida", "c1", QUOTE, "r")
        out = await _use_case([cand], {"antasida": [_product("Antasida", "EREG1000000004", rx=True)]}).execute(QUESTION)
        self.assertTrue(out.recommendations[0].requires_prescription)

    async def test_catalog_outage_reports_status_instead_of_guessing(self):
        cand = MedicineCandidate("antasida", "c1", QUOTE, "r")
        out = await _use_case([cand], {}, fail_catalog=True).execute(QUESTION)
        self.assertEqual(out.status, "catalog_unavailable")
        self.assertEqual(out.recommendations, [])
