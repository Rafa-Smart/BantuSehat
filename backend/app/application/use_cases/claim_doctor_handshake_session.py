import asyncio
from datetime import datetime, timezone
from app.application.services.keyed_lock import KeyedLock
from app.domain.entities.doctor_handshake import HandshakeStatus
from app.domain.repositories.base_doctor_handshake_repository import BaseDoctorHandshakeRepository
from app.application.dtos.handshake_dtos import ClaimHandshakeDTO, ClaimHandshakeResultDTO
from app.application.services.handshake_crypto import (
    generate_session_token,
    verify_pin,
)


MAX_PIN_ATTEMPTS = 5

# Guesses against one session must be evaluated one at a time. Otherwise many
# parallel requests all read the same stale failure counter and each get checked
# before the lockout engages. The registry is module-level so it is shared by
# every use case instance, whatever the dependency wiring creates per request.
_ATTEMPT_LOCKS = KeyedLock()


class ClaimDoctorHandshakeSessionUseCase:
    def __init__(self, handshake_repo: BaseDoctorHandshakeRepository):
        self.handshake_repo = handshake_repo

    async def execute(self, dto: ClaimHandshakeDTO) -> ClaimHandshakeResultDTO:
        async with _ATTEMPT_LOCKS.for_key(dto.handshake_id):
            return await self._claim(dto)

    async def _claim(self, dto: ClaimHandshakeDTO) -> ClaimHandshakeResultDTO:
        session = await self.handshake_repo.get_session_by_id(dto.handshake_id)
        if not session:
            raise ValueError("Sesi periksa tidak ditemukan.")

        now = datetime.now(timezone.utc)
        if session.status != HandshakeStatus.PENDING:
            raise ValueError(f"Sesi periksa tidak aktif (status: {session.status.value}).")

        if session.is_expired(now):
            await self.handshake_repo.mark_expired(session.id)
            raise ValueError("Sesi periksa telah kedaluwarsa.")

        if session.failed_attempts >= MAX_PIN_ATTEMPTS:
            await self.handshake_repo.record_failed_attempt(session.id, session.failed_attempts, auto_burn=True)
            raise ValueError("Batas percobaan PIN tercapai. Sesi telah dibatalkan demi keamanan pasien.")

        # Validate numeric format
        clean_pin = (dto.pin or "").strip()
        if not (clean_pin.isdigit() and len(clean_pin) == 4):
            new_attempts = session.failed_attempts + 1
            auto_burn = (new_attempts >= MAX_PIN_ATTEMPTS)
            await self.handshake_repo.record_failed_attempt(session.id, new_attempts, auto_burn=auto_burn)
            if auto_burn:
                raise ValueError("Format PIN tidak valid. Batas percobaan tercapai; sesi dibatalkan.")
            remaining = MAX_PIN_ATTEMPTS - new_attempts
            raise ValueError(f"Format PIN harus 4 digit angka. Sisa percobaan: {remaining} kali.")

        # scrypt is deliberately slow: keep it off the event loop.
        is_valid = await asyncio.to_thread(
            verify_pin, clean_pin, session.pin_salt, session.pin_hash
        )
        if not is_valid:
            new_attempts = session.failed_attempts + 1
            auto_burn = (new_attempts >= MAX_PIN_ATTEMPTS)
            await self.handshake_repo.record_failed_attempt(session.id, new_attempts, auto_burn=auto_burn)
            if auto_burn:
                raise ValueError("PIN salah. Batas 5 kali percobaan tercapai. Sesi telah dibatalkan demi keamanan.")
            remaining = MAX_PIN_ATTEMPTS - new_attempts
            raise ValueError(f"PIN salah. Sisa percobaan: {remaining} kali.")

        # Successfully claimed
        claimed = await self.handshake_repo.claim_session(session.id)
        session_token = generate_session_token(session.id, session.pin_salt)

        return ClaimHandshakeResultDTO(
            handshake_id=session.id,
            session_token=session_token,
            soap_bundle=session.encrypted_soap_payload,
            expires_at=session.expires_at,
        )
