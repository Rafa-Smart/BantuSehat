import logging
import re
from typing import List, Optional
from urllib.parse import quote

import httpx

from app.domain.entities.medicine import DrugClass, Medicine

logger = logging.getLogger("healty.openfda_medicine_client")

OPENFDA_LABEL_URL = "https://api.fda.gov/drug/label.json"
RXNAV_DRUGS_URL = "https://rxnav.nlm.nih.gov/REST/drugs.json"


def _clean_text(value: object, max_len: int = 400) -> str:
    if isinstance(value, list):
        raw = " ".join(str(v) for v in value if isinstance(v, str))
    elif isinstance(value, str):
        raw = value
    else:
        return ""
    cleaned = re.sub(r"\s+", " ", raw).strip()
    if len(cleaned) <= max_len:
        return cleaned
    return cleaned[: max_len - 1].rsplit(" ", 1)[0] + "…"


def _generic_name(openfda: dict) -> str:
    generic_list = openfda.get("generic_name") or openfda.get("substance_name") or []
    if isinstance(generic_list, list) and generic_list:
        return str(generic_list[0]).strip().title()
    return ""


def _brand_names(openfda: dict) -> List[str]:
    brand_list = openfda.get("brand_name") or []
    return [
        str(b).strip().title()
        for b in (brand_list if isinstance(brand_list, list) else [])
        if isinstance(b, str) and b.strip()
    ][:6]


def _is_prescription(openfda: dict) -> bool:
    product_types = " ".join(
        str(t).upper()
        for t in (openfda.get("product_type") or [])
        if isinstance(t, str)
    )
    return "PRESCRIPTION" in product_types


def _warnings_text(row: dict) -> str:
    warning_snippet = _clean_text(
        row.get("boxed_warning") or row.get("warnings") or row.get("warnings_and_cautions"),
        260,
    )
    if warning_snippet:
        return f"Sumber: OpenFDA (FDA AS). {warning_snippet}"
    return "Sumber: OpenFDA (FDA AS). Pastikan izin edar BPOM lokal & konsultasikan dengan apoteker/dokter."


def _source_url(openfda: dict) -> str:
    set_ids = openfda.get("spl_set_id")
    if isinstance(set_ids, list) and set_ids and isinstance(set_ids[0], str):
        return f"https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid={quote(set_ids[0].strip())}"
    return "https://open.fda.gov/apis/drug/label/"


class OpenFdaMedicineClient:
    """Klien publik tanpa API key untuk OpenFDA Drug Label & NIH RxNav."""

    def __init__(self, timeout_seconds: float = 7.0):
        self._timeout = timeout_seconds

    async def search_medicines(self, query: str, limit: int = 10) -> List[Medicine]:
        clean_q = re.sub(r'["\\]+', " ", query).strip()
        if not clean_q:
            return []
        safe_limit = min(max(limit, 1), 25)

        results = await self._search_openfda(clean_q, safe_limit)
        if results:
            return results
        return await self._search_rxnav(clean_q, safe_limit)

    async def _search_openfda(self, query: str, limit: int) -> List[Medicine]:
        escaped = query.replace(" ", "+")
        search_expr = (
            f'openfda.generic_name:"{escaped}"'
            f'+OR+openfda.brand_name:"{escaped}"'
            f'+OR+indications_and_usage:"{escaped}"'
        )
        url = f"{OPENFDA_LABEL_URL}?search={search_expr}&limit={limit}"
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                resp = await client.get(url, headers={"User-Agent": "BantuSehat/1.0"})
                if resp.status_code == 404:
                    return []
                resp.raise_for_status()
                payload = resp.json()
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("OpenFDA lookup failed (%s)", type(exc).__name__)
            return []

        raw_results = payload.get("results")
        if not isinstance(raw_results, list):
            return []

        medicines: List[Medicine] = []
        seen_names: set[str] = set()
        for row in raw_results:
            med = self._map_openfda_row(row)
            if med is None:
                continue
            key = med.generic_name.lower()
            if key in seen_names:
                continue
            seen_names.add(key)
            medicines.append(med)
        return medicines

    @staticmethod
    def _map_openfda_row(row: object) -> Optional[Medicine]:
        if not isinstance(row, dict):
            return None
        openfda = row.get("openfda") if isinstance(row.get("openfda"), dict) else {}
        generic_name = _generic_name(openfda)
        if not generic_name:
            return None
        is_rx = _is_prescription(openfda)
        drug_class = DrugClass.KERAS if is_rx else DrugClass.BEBAS_TERBATAS

        return Medicine(
            id=None,
            generic_name=generic_name,
            brand_names=_brand_names(openfda),
            drug_class=drug_class,
            indication=_clean_text(row.get("indications_and_usage"), 420),
            standard_dosage=_clean_text(row.get("dosage_and_administration"), 320),
            contraindications=None,
            warnings=_warnings_text(row),
            online_search_query=None,
            is_prescription_required=is_rx,
            bpom_registration_number=None,
            source_url=_source_url(openfda),
            verified_at=None,
            registration_expires_at=None,
        )

    async def _search_rxnav(self, query: str, limit: int) -> List[Medicine]:
        try:
            async with httpx.AsyncClient(timeout=self._timeout) as client:
                resp = await client.get(
                    RXNAV_DRUGS_URL,
                    params={"name": query},
                    headers={"User-Agent": "BantuSehat/1.0"},
                )
                resp.raise_for_status()
                payload = resp.json()
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("RxNav lookup failed (%s)", type(exc).__name__)
            return []

        concept_groups = (
            payload.get("drugGroup", {}).get("conceptGroup")
            if isinstance(payload.get("drugGroup"), dict)
            else None
        )
        if not isinstance(concept_groups, list):
            return []

        medicines: List[Medicine] = []
        seen: set[str] = set()
        for group in concept_groups:
            props = group.get("conceptProperties") if isinstance(group, dict) else None
            if not isinstance(props, list):
                continue
            for prop in props:
                if not isinstance(prop, dict):
                    continue
                name = str(prop.get("name") or "").strip()
                rxcui = str(prop.get("rxcui") or "").strip()
                if not name or name.lower() in seen:
                    continue
                seen.add(name.lower())
                medicines.append(
                    Medicine(
                        id=None,
                        generic_name=name,
                        brand_names=[],
                        drug_class=DrugClass.KERAS,
                        indication="",
                        standard_dosage="",
                        contraindications=None,
                        warnings="Sumber: NIH/NLM RxNav. Pastikan izin edar BPOM lokal & konsultasikan dengan apoteker/dokter.",
                        online_search_query=None,
                        is_prescription_required=True,
                        bpom_registration_number=None,
                        source_url=f"https://mor.nlm.nih.gov/RxNav/search?searchBy=RXCUI&searchTerm={quote(rxcui)}"
                        if rxcui
                        else "https://rxnav.nlm.nih.gov/",
                        verified_at=None,
                        registration_expires_at=None,
                    )
                )
                if len(medicines) >= limit:
                    return medicines
        return medicines
