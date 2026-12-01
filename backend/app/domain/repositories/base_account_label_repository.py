from abc import ABC, abstractmethod
from typing import Optional


class BaseAccountLabelRepository(ABC):
    @abstractmethod
    async def get_label(self, user_id: str) -> Optional[str]:
        raise NotImplementedError

    @abstractmethod
    async def save_label(self, user_id: str, label: str) -> str:
        raise NotImplementedError
