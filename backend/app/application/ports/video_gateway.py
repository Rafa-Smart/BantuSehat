"""Video provider contract; consultation policy does not depend on Daily."""

from typing import Protocol


class VideoUnavailable(Exception):
    pass


class VideoGateway(Protocol):
    async def ensure_room(self, name: str, start_epoch: int, end_epoch: int) -> str: ...
    async def token(self, name: str, user_id: str, display_name: str,
                    start_epoch: int, end_epoch: int) -> str: ...
    async def close_room(self, name: str, participant_ids: list[str]) -> None: ...
