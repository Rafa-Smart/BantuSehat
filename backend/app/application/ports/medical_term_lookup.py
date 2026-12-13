from typing import Literal, Protocol


class MedicalTermLookup(Protocol):
    """Remote medical terminology lookup (RxTerms drugs, clinical conditions)."""

    async def search(self, source: Literal["rxterms", "conditions"], query: str) -> list[str]: ...
