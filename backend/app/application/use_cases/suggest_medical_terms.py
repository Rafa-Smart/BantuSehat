"""Use case for interactive medical term suggestions (allergies, chronic conditions, medications)."""

from __future__ import annotations

import re
from typing import Literal, Optional

from app.application.ports.medical_term_lookup import MedicalTermLookup
from app.application.ports.rest_table_gateway import RestTableGateway

SuggestionKind = Literal["allergy", "condition", "medication"]

# PostgREST filter syntax uses , ( ) . : * and quotes. Anything outside letters,
# digits, spaces, and hyphens is dropped so user text can never add filters.
_FILTER_UNSAFE_CHARS = re.compile(r"[^\w\s-]|_")
_MIN_FILTER_QUERY_LENGTH = 2


def to_filter_safe_query(raw: str) -> str:
    """Return ``raw`` reduced to characters that are inert inside a PostgREST filter."""
    return " ".join(_FILTER_UNSAFE_CHARS.sub(" ", raw).split())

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

    def __init__(
        self,
        supabase_client: Optional[RestTableGateway] = None,
        nlm_client: Optional[MedicalTermLookup] = None,
    ):
        self._client = supabase_client
        self._term_lookup = nlm_client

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
                remote_matches.extend(await self._search_nlm("rxterms", q))
        elif kind == "condition":
            remote_matches.extend(await self._search_nlm("conditions", q))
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
        safe_query = to_filter_safe_query(query)
        if len(safe_query) < _MIN_FILTER_QUERY_LENGTH:
            return []
        try:
            rows = await self._client.get(
                "medicines",
                params={
                    "select": "name,generic_name",
                    "or": f"(name.ilike.*{safe_query}*,generic_name.ilike.*{safe_query}*)",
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

    async def _search_nlm(self, source: Literal["rxterms", "conditions"], query: str) -> list[str]:
        if self._term_lookup is None:
            return []
        try:
            return await self._term_lookup.search(source, query)
        except Exception:
            return []
