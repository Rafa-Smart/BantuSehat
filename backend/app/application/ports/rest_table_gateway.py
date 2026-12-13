"""Port baca tabel REST (mis. Supabase PostgREST) untuk pencarian saran istilah medis."""

from typing import Any, Dict, List, Optional, Protocol


class RestTableGateway(Protocol):
    @property
    def is_configured(self) -> bool: ...

    async def get(self, table: str, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]: ...
