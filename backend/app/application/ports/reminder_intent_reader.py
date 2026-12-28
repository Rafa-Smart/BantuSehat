"""Port pembaca niat pengingat dari pesan chat, bahasa apa pun."""

from typing import Optional, Protocol

from app.domain.entities.reminder_draft import ReminderIntent


class ReminderIntentReader(Protocol):
    async def read(self, message: str) -> Optional[ReminderIntent]:
        """Niat dari pesan; None bila pembaca tidak tersedia atau gagal (pemanggil memakai cadangan)."""
        ...
