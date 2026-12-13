from typing import Literal

import httpx

_NLM_CONDITIONS_URL = "https://clinicaltables.nlm.nih.gov/api/conditions/v3/search"
_NLM_RXTERMS_URL = "https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search"
_URLS = {"rxterms": _NLM_RXTERMS_URL, "conditions": _NLM_CONDITIONS_URL}


class NlmClinicalTablesClient:
    """NLM Clinical Tables v3 lookup; any failure yields an empty result."""

    async def search(self, source: Literal["rxterms", "conditions"], query: str) -> list[str]:
        try:
            async with httpx.AsyncClient(timeout=2.0) as http:
                resp = await http.get(_URLS[source], params={"terms": query, "maxList": "8"})
                if resp.status_code != 200:
                    return []
                payload = resp.json()
                # NLM Clinical Tables v3 returns [total, codes, extra, display_strings_matrix]
                if isinstance(payload, list) and len(payload) >= 4 and isinstance(payload[3], list):
                    return [str(entry[0]) for entry in payload[3] if isinstance(entry, list) and entry]
        except Exception:
            return []
        return []
