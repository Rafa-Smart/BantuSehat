from abc import ABC, abstractmethod


class BasePatientAccessRepository(ABC):
    @abstractmethod
    async def owns_consultation(self, user_id: str, consultation_id: str) -> bool:
        """Return whether this consultation belongs to the authenticated patient."""
