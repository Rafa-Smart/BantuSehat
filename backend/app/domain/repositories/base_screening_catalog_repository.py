"""Port for screening catalogs, independent of database adapters."""

from typing import Any, Dict, Protocol


class BaseScreeningCatalogRepository(Protocol):
    async def load_all_modules(self) -> Dict[str, Dict[str, Any]]: ...
