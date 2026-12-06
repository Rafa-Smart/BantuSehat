"""External medicine provider port for application use cases."""

from typing import List, Protocol

from app.domain.entities.medicine import Medicine


class ExternalMedicineProvider(Protocol):
    async def search_medicines(self, query: str, limit: int = 10) -> List[Medicine]: ...
