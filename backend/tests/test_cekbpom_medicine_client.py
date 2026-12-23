import json
import unittest
from datetime import date, datetime, timedelta, timezone
from urllib.parse import parse_qs

import httpx

from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.domain.entities.medicine import DrugClass, Medicine
from app.infrastructure.external.cekbpom_medicine_client import (
    BPOM_URL,
    BpomSharedState,
    CekBpomMedicineClient,
    parse_detail,
)
from app.infrastructure.external.medicine_provider_chain import FallbackMedicineProvider

TODAY = date(2026, 12, 21)
TOKEN = "tok-123"


def row(nie, product_id, name="PARACETAMOL", app_id="05", issued="2026-01-01"):
    return {"PRODUCT_ID": product_id, "APPLICATION_ID": app_id, "PRODUCT_REGISTER": nie,
            "PRODUCT_DATE": issued, "PRODUCT_NAME": name, "PRODUCT_PACKAGE": "DUS, 10 STRIP @ 10 TABLET"}


def detail_page(expires, composition, form="TABLET"):
    return (
        "<html><style>.x{color:red}</style><body><div>Masa Berlaku s/d</div>"
        f"<div>{expires}</div><div>Komposisi</div><div>{composition}</div>"
        f"<div>Pendaftar</div><div>PT X</div><div>Bentuk Sediaan</div><div>{form}</div></body></html>"
    )


class FakeBpom:
    """Server Cek BPOM tiruan: CSRF, daftar produk, dan halaman detail."""

    def __init__(self, rows, details, fail_list=False, expire_token_once=False):
        self.rows, self.details = rows, details
        self.fail_list, self.expire_token_once = fail_list, expire_token_once
        self.requests = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append((request.method, request.url.path))
        if request.url.path == "/all-produk":
            return httpx.Response(200, text=f'<meta name="csrf-token" content="{TOKEN}">',
                                  headers={"set-cookie": "session=abc; Path=/"})
        if request.url.path == "/produk-dt/all":
            if self.fail_list:
                return httpx.Response(500)
            if self.expire_token_once:
                self.expire_token_once = False
                return httpx.Response(419)
            if request.headers.get("x-csrf-token") != TOKEN:
                return httpx.Response(419)
            form = parse_qs(request.content.decode())
            # Pencarian per nama dan per komposisi mengembalikan baris yang sama.
            assert form["length"] == ["100"] and form["columns[0][data]"] == ["PRODUCT_ID"]
            return httpx.Response(200, json={"data": self.rows})
        product_id = request.url.path.split("/")[2]
        page = self.details.get(product_id)
        return httpx.Response(200, text=page) if page else httpx.Response(500)


def make_client(server, shared=None):
    shared = shared or BpomSharedState()
    return CekBpomMedicineClient(transport=httpx.MockTransport(server), shared=shared, today=lambda: TODAY), shared


class CekBpomClientTests(unittest.IsolatedAsyncioTestCase):
    async def test_maps_registration_with_provenance_and_no_clinical_claims(self):
        server = FakeBpom(
            [row("GBL2630710910A1", "EREG0000000001", "PARACETAMOL"),
             row("DTL7219930204A1", "EREG0000000002", "PANADOL &amp; CO"),
             row("GKL2613329309A1", "EREG0000000003", "TRAMAL")],
            {"EREG0000000001": detail_page("2031-11-14", "PARACETAMOL"),
             "EREG0000000002": detail_page("2030-01-01", "PARACETAMOL CAFFEINE"),
             "EREG0000000003": detail_page("2031-05-05", "TRAMADOL")},
        )
        client, _ = make_client(server)
        found = await client.search_medicines("paracetamol", limit=10)

        self.assertEqual({m.bpom_registration_number for m in found},
                         {"GBL2630710910A1", "DTL7219930204A1", "GKL2613329309A1"})
        by_nie = {m.bpom_registration_number: m for m in found}
        bebas, terbatas, keras = by_nie["GBL2630710910A1"], by_nie["DTL7219930204A1"], by_nie["GKL2613329309A1"]
        self.assertEqual((bebas.drug_class, terbatas.drug_class, keras.drug_class),
                         (DrugClass.BEBAS, DrugClass.BEBAS_TERBATAS, DrugClass.KERAS))
        self.assertEqual((bebas.is_prescription_required, keras.is_prescription_required), (False, True))
        self.assertEqual(terbatas.brand_names, ["Panadol & Co"])
        self.assertEqual(bebas.brand_names, [])
        for med in found:
            self.assertEqual(med.indication, "")
            self.assertEqual(med.standard_dosage, "")
            self.assertIn("hanya registrasi produk", med.warnings)
            self.assertRegex(med.source_url, r"^https://cekbpom\.pom\.go\.id/produk/EREG\d+/05/detail$")
            verified = datetime.fromisoformat(med.verified_at)
            self.assertLess(abs(datetime.now(timezone.utc) - verified), timedelta(minutes=1))
            self.assertGreater(date.fromisoformat(med.registration_expires_at), TODAY)

    async def test_drops_expired_non_drug_and_malformed_registrations(self):
        server = FakeBpom(
            [row("GBL2630710910A1", "EREG0000000001"),
             row("GBL2216010337A1", "EREG0000000002"),
             row("SD265052541", "EREG0000000003"),
             row("GBL1815628137A1", "../etc/passwd"),
             row("GBL2558402637A1", "EREG0000000005", app_id="x1")],
            {"EREG0000000001": detail_page("2031-11-14", "PARACETAMOL"),
             "EREG0000000002": detail_page("2026-12-21", "PARACETAMOL"),
             "EREG0000000003": detail_page("2031-11-14", "PARACETAMOL")},
        )
        client, _ = make_client(server)
        found = await client.search_medicines("paracetamol")
        self.assertEqual([m.bpom_registration_number for m in found], ["GBL2630710910A1"])
        fetched = {path for _, path in server.requests if "/detail" in path}
        self.assertEqual(fetched, {"/produk/EREG0000000001/05/detail", "/produk/EREG0000000002/05/detail"})

    async def test_keeps_only_newest_row_per_registration_number(self):
        server = FakeBpom(
            [row("GBL2630710910A1", "EREG0000000001", issued="2024-01-01"),
             row("GBL2630710910A1", "EREG0000000009", issued="2026-06-01")],
            {"EREG0000000009": detail_page("2031-11-14", "PARACETAMOL"),
             "EREG0000000001": detail_page("2026-01-01", "PARACETAMOL")},
        )
        client, _ = make_client(server)
        found = await client.search_medicines("paracetamol")
        self.assertEqual(len(found), 1)
        self.assertIn("EREG0000000009", found[0].source_url)

    async def test_repeated_search_is_served_from_shared_cache(self):
        server = FakeBpom([row("GBL2630710910A1", "EREG0000000001")],
                          {"EREG0000000001": detail_page("2031-11-14", "PARACETAMOL")})
        client, shared = make_client(server)
        first = await client.search_medicines("Paracetamol")
        calls = len(server.requests)
        second = await make_client(server, shared)[0].search_medicines("paracetamol")
        self.assertEqual(first, second)
        self.assertEqual(len(server.requests), calls)

    async def test_expired_csrf_token_is_refreshed_once(self):
        server = FakeBpom([row("GBL2630710910A1", "EREG0000000001")],
                          {"EREG0000000001": detail_page("2031-11-14", "PARACETAMOL")}, expire_token_once=True)
        client, _ = make_client(server)
        found = await client.search_medicines("paracetamol")
        self.assertEqual(len(found), 1)
        self.assertGreaterEqual([p for _, p in server.requests].count("/all-produk"), 2)

    async def test_outage_returns_empty_and_pauses_requests_until_backoff_ends(self):
        clock = [1000.0]
        shared = BpomSharedState(clock=lambda: clock[0])
        server = FakeBpom([], {}, fail_list=True)
        client, _ = make_client(server, shared)
        self.assertEqual(await client.search_medicines("paracetamol"), [])
        calls = len(server.requests)
        self.assertEqual(await client.search_medicines("ibuprofen"), [])
        self.assertEqual(len(server.requests), calls, "tidak boleh menghajar server saat backoff")
        clock[0] += 61
        server.fail_list = False
        await client.search_medicines("ibuprofen")
        self.assertGreater(len(server.requests), calls)

    async def test_one_failing_detail_page_does_not_hide_other_results(self):
        server = FakeBpom(
            [row("GBL2630710910A1", "EREG0000000001"), row("GBL2216010337A1", "EREG0000000002")],
            {"EREG0000000001": detail_page("2031-11-14", "PARACETAMOL")},
        )
        client, _ = make_client(server)
        found = await client.search_medicines("paracetamol")
        self.assertEqual([m.bpom_registration_number for m in found], ["GBL2630710910A1"])

    async def test_short_or_control_character_queries_never_reach_the_network(self):
        server = FakeBpom([], {})
        client, _ = make_client(server)
        for query in ("", "ab", "  \n\t "):
            self.assertEqual(await client.search_medicines(query), [])
        self.assertEqual(server.requests, [])

    def test_parse_detail_requires_expiry_and_composition(self):
        info = parse_detail(detail_page("2031-11-14", "PARACETAMOL"))
        self.assertEqual((info["expires"], info["composition"]), (date(2031, 11, 14), "PARACETAMOL"))
        self.assertIsNone(parse_detail("<html>tidak ada data</html>"))
        self.assertIsNone(parse_detail(detail_page("2031-13-45", "X")))


class FakeProvider:
    def __init__(self, result=None, error=None):
        self.result, self.error, self.calls = result or [], error, 0

    async def search_medicines(self, query, limit=10):
        self.calls += 1
        if self.error:
            raise self.error
        return self.result


def med(name, nie=None):
    return Medicine(id=None, generic_name=name, brand_names=[], drug_class=DrugClass.BEBAS, indication="",
                    standard_dosage="", contraindications=None, warnings=None, online_search_query=None,
                    is_prescription_required=False, bpom_registration_number=nie)


class ProviderChainTests(unittest.IsolatedAsyncioTestCase):
    async def test_fallback_is_not_called_when_primary_has_results(self):
        primary, fallback = FakeProvider([med("A", "GBL2630710910A1")]), FakeProvider([med("B")])
        self.assertEqual([m.generic_name for m in await FallbackMedicineProvider(primary, fallback).search_medicines("a")], ["A"])
        self.assertEqual(fallback.calls, 0)

    async def test_fallback_runs_when_primary_is_empty_or_fails(self):
        for primary in (FakeProvider([]), FakeProvider(error=RuntimeError("boom"))):
            fallback = FakeProvider([med("B")])
            found = await FallbackMedicineProvider(primary, fallback).search_medicines("b")
            self.assertEqual([m.generic_name for m in found], ["B"])


class MergeByRegistrationTests(unittest.TestCase):
    def test_same_registration_is_deduplicated_but_distinct_registrations_are_kept(self):
        catalog = [med("Parasetamol Tablet", "GBL2630710910A1")]
        live = [med("Paracetamol", "GBL2630710910A1"), med("Parasetamol Tablet", "GBL2216010337A1"), med("Paracetamol", None)]
        merged = SearchMedicinesUseCase._merge_unique_medicines(catalog, live)
        self.assertEqual([(m.generic_name, m.bpom_registration_number) for m in merged], [
            ("Parasetamol Tablet", "GBL2630710910A1"),
            ("Parasetamol Tablet", "GBL2216010337A1"),
            ("Paracetamol", None),
        ])


class RefAndCoalescingTests(unittest.IsolatedAsyncioTestCase):
    def _page(self):
        return ("<html><body>Obat PARACETAMOL - GBL2216010337A1 Tanggal Terbit 2026-12-17 "
                "Masa Berlaku s/d 2031-12-17 Komposisi PARACETAMOL Pendaftar PT X - Indonesia - "
                "Bentuk Sediaan SIRUP Kemasan BOTOL @ 60 ML e-Labelling</body></html>")

    async def test_ref_detail_returns_one_product_with_nie_name_and_form(self):
        server = FakeBpom([], {"EREG10019512600019": self._page()})
        client, _ = make_client(server)
        med = await client.get_medicine("EREG10019512600019.05")
        self.assertEqual(med.bpom_registration_number, "GBL2216010337A1")
        self.assertEqual(med.generic_name, "Paracetamol")
        self.assertEqual(med.drug_class, DrugClass.BEBAS)
        self.assertEqual(med.source_url, f"{BPOM_URL}/produk/EREG10019512600019/05/detail")

    async def test_malformed_ref_never_reaches_the_network(self):
        server = FakeBpom([], {})
        client, _ = make_client(server)
        for ref in ("", "../../admin", "EREG1.05/../x", "EREG1.abc", "produk.05", "EREG1.05.06"):
            self.assertIsNone(await client.get_medicine(ref))
        self.assertEqual(server.requests, [])

    async def test_identical_concurrent_searches_share_one_upstream_fetch(self):
        server = FakeBpom([row("GBL2630710910A1", "EREG0000000001")],
                          {"EREG0000000001": detail_page("2031-11-14", "PARACETAMOL")})
        client, _ = make_client(server)
        import asyncio as _asyncio
        results = await _asyncio.gather(*(client.search_medicines("paracetamol") for _ in range(5)))
        self.assertTrue(all(len(r) == 1 for r in results))
        list_calls = [p for _, p in server.requests if p == "/produk-dt/all"]
        self.assertEqual(len(list_calls), 2, "satu pencarian = dua POST (nama dan komposisi), bukan 5x")


if __name__ == "__main__":
    unittest.main()
