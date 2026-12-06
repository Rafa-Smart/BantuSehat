"""Web push sender gateway port."""

from typing import Any, Protocol


class WebPushGateway(Protocol):
    @property
    def is_configured(self) -> bool: ...

    async def send(self, subscription: dict[str, Any], payload: dict[str, Any]) -> tuple[bool, bool]: ...
