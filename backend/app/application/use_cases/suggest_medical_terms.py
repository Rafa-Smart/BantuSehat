"""Use case for interactive medical term suggestions (allergies, chronic conditions, medications)."""

from __future__ import annotations

from typing import Literal, Optional

import httpx

from app.application.ports.rest_table_gateway import RestTableGateway

SuggestionKind = Literal["allergy", "condition", "medication"]

CURATED_ALLERGIES: tuple[str, ...] = (
    "Penisilin",
    "Amoxicillin",
    "Antibiotik Sulfa (Kotrimoksazol)",
    "Aspirin / NSAID",
    "Ibuprofen",
    "Paracetamol",
    "Metamizole (Antalgin)",
    "Udang / Seafood",
    "Kacang Tanah",
    "Telur",
    "Susu Sapi",
    "Gandum / Gluten",
    "Debu Rumah / Tungau",
    "Bulu Hewan",
    "Serbuk Sari",
    "Dingin (Urtikaria Dingin)",
    "Lateks",
)

CURATED_CONDITIONS: tuple[str, ...] = (
    "Hipertensi (Tekanan Darah Tinggi)",
    "Diabetes Mellitus Tipe 2",
    "Diabetes Mellitus Tipe 1",
    "Asma",
    "Penyakit Jantung Koroner",
    "Gagal Ginjal Kronis",
    "Dislipidemia (Kolesterol Tinggi)",
    "Asam Urat (Gout)",
    "GERD / Asam Lambung Kronis",
    "PPOK (Penyakit Paru Obstruktif Kronis)",
    "Hipotiroid / Hipertiroid",
    "Riwayat Stroke",
    "Anemia",
    "Osteoarthritis (Radang Sendi)",
    "Migrain Kronis",
    "Hepatitis B",
    "Epilepsi",
)

CURATED_MEDICATIONS: tuple[str, ...] = (
    "Metformin",
    "Amlodipine",
    "Captopril",
    "Lisinopril",
    "Valsartan",
    "Bisoprolol",
    "Simvastatin",
    "Atorvastatin",
    "Glimepiride",
    "Insulin Basal / Prandial",
    "Salbutamol Inhaler",
    "Budesonide Inhaler",
    "Omeprazole",
    "Lansoprazole",
    "Aspirin (Pengencer Darah)",
    "Clopidogrel",
    "Allopurinol",
    "Levothyroxine",
    "Paracetamol",
    "Cetirizine",
)

_NLM_CONDITIONS_URL = "https://clinicaltables.nlm.nih.gov/api/conditions/v3/search"
_NLM_RXTERMS_URL = "https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search"


def _dedupe_merge(primary: list[str], extra: list[str], limit: int) -> list[str]:
    seen: set[str] = set()
    merged: list[str] = []
    for item in [*primary, *extra]:
        clean = " ".join(str(item).split()).strip()
        if not clean:
            continue
        key = clean.casefold()
        if key in seen:
            continue
        seen.add(key)
        merged.append(clean)
        if len(merged) >= limit:
            break
    return merged


class SuggestMedicalTermsUseCase:
    """Provides curated + live DB/API medical suggestions for interactive tag inputs."""

    def __init__(self, supabase_client: Optional[RestTableGateway] = None):
        self._client = supabase_client

    async def suggest(
        self,
        kind: SuggestionKind,
        query: str = "",
        limit: int = 12,
    ) -> list[str]:
        q = " ".join(query.split()).strip()
        q_lower = q.casefold()
        capped_limit = max(1, min(limit, 25))

        catalog = self._catalog_for(kind)
        if q_lower:
            local_matches = [item for item in catalog if q_lower in item.casefold()]
        else:
            local_matches = list(catalog[:capped_limit])

        if len(q) < 2:
            return local_matches[:capped_limit]

        remote_matches: list[str] = []
        if kind == "medication":
            remote_matches.extend(await self._search_supabase_medicines(q))
            if len(local_matches) + len(remote_matches) < 5:
                remote_matches.extend(await self._search_nlm(_NLM_RXTERMS_URL, q))
        elif kind == "condition":
            remote_matches.extend(await self._search_nlm(_NLM_CONDITIONS_URL, q))
        elif kind == "allergy":
            meds = await self._search_supabase_medicines(q)
            remote_matches.extend([f"Alergi {m}" for m in meds[:5]])

        return _dedupe_merge(local_matches, remote_matches, capped_limit)

    @staticmethod
    def _catalog_for(kind: SuggestionKind) -> tuple[str, ...]:
        if kind == "allergy":
            return CURATED_ALLERGIES
        if kind == "condition":
            return CURATED_CONDITIONS
        return CURATED_MEDICATIONS

    async def _search_supabase_medicines(self, query: str) -> list[str]:
        if not self._client or not self._client.is_configured:
            return []
        try:
            rows = await self._client.get(
                "medicines",
                params={
                    "select": "name,generic_name",
                    "or": f"(name.ilike.*{query}*,generic_name.ilike.*{query}*)",
                    "limit": "8",
                },
            )
            results: list[str] = []
            for row in rows or []:
                name = str(row.get("name") or "").strip()
                generic = str(row.get("generic_name") or "").strip()
                if name:
                    results.append(name)
                if generic and generic.casefold() != name.casefold():
                    results.append(generic)
            return results
        except Exception:
            return []

    async def _search_nlm(self, url: str, query: str) -> list[str]:
        try:
            async with httpx.AsyncClient(timeout=2.0) as http:
                resp = await http.get(url, params={"terms": query, "maxList": "8"})
                if resp.status_code != 200:
                    return []
                payload = resp.json()
                # NLM Clinical Tables v3 returns [total, codes, extra, display_strings_matrix]
                if isinstance(payload, list) and len(payload) >= 4 and isinstance(payload[3], list):
                    return [str(entry[0]) for entry in payload[3] if isinstance(entry, list) and entry]
        except Exception:
            return []
        return []
