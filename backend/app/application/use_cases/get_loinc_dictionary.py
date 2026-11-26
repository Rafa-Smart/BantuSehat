from typing import Any, Sequence


class GetLoincDictionaryUseCase:
    """Serve the standardized Kemenkes LOINC laboratory reference catalog."""

    def __init__(self, entries: Sequence[dict[str, Any]]) -> None:
        self._entries = tuple(entries)

    def execute(self) -> tuple[dict[str, Any], ...]:
        """Return all registered LOINC standard entries."""
        return self._entries
