import logging
from typing import Any, Dict, List

from app.core.errors import ThirdPartyServiceError

logger = logging.getLogger("healty.supabase_soap_repo")


async def read_rows(supabase, table: str, params: Dict[str, str]) -> List[Dict[str, Any]]:
    """GET rows from PostgREST, mapping every failure to ThirdPartyServiceError."""
    if supabase is None or not getattr(supabase, "is_configured", True):
        raise ThirdPartyServiceError("Data rekam medis sementara tidak tersedia.")
    try:
        rows = await supabase.get(table, params)
    except Exception as exc:
        logger.warning("Pembacaan %s gagal (%s).", table, type(exc).__name__)
        raise ThirdPartyServiceError("Data rekam medis sementara tidak tersedia.") from exc
    if not isinstance(rows, list) or any(not isinstance(row, dict) for row in rows):
        raise ThirdPartyServiceError("Respons data rekam medis tidak valid.")
    return rows
