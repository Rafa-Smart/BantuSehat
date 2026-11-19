from abc import ABC, abstractmethod


class BasePatientRateLimitRepository(ABC):
    @abstractmethod
    async def consume(self, user_id: str, bucket: str, per_minute: int, per_hour: int) -> int:
        """Consume one request and return seconds to wait, or zero when allowed."""
