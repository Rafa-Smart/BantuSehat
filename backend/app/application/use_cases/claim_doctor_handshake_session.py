from datetime import datetime, timezone
from app.domain.entities.doctor_handshake import HandshakeStatus
from app.domain.repositories.base_doctor_handshake_repository import BaseDoctorHandshakeRepository
from app.application.dtos.handshake_dtos import ClaimHandshakeDTO, ClaimHandshakeResultDTO
from app.application.services.handshake_crypto import (
    generate_session_token,
    verify_pin,
)


class ClaimDoctorHandshakeSessionUseCase:
    def __init__(self, handshake_repo: BaseDoctorHandshakeRepository, secret_key: str):
        self.handshake_repo = handshake_repo
        self.secret_key = secret_key

    async def execute(self, dto: ClaimHandshakeDTO) -> ClaimHandshakeResultDTO:
        session = await self.handshake_repo.get_session_by_id(dto.handshake_id)
        if not session:
            raise ValueError("Sesi periksa tidak ditemukan.")

        now = datetime.now(timezone.utc)
        if session.status != HandshakeStatus.PENDING:
            raise ValueError(f"Sesi periksa tidak aktif (status: {session.status.value}).")

        if session.is_expired(now):
            await self.handshake_repo.mark_expired(session.id)
            raise ValueError("Sesi periksa telah kedaluwarsa.")

        if session.failed_attempts >= 5:
            await self.handshake_repo.record_failed_attempt(session.id, session.failed_attempts, auto_burn=True)
            raise ValueError("Batas percobaan PIN tercapai. Sesi telah dibatalkan demi keamanan pasien.")

        # Validate numeric format
        clean_pin = (dto.pin or "").strip()
        if not (clean_pin.isdigit() and len(clean_pin) == 4):
            new_attempts = session.failed_attempts + 1
            auto_burn = (new_attempts >= 5)
            await self.handshake_repo.record_failed_attempt(session.id, new_attempts, auto_burn=auto_burn)
            if auto_burn:
                raise ValueError("Format PIN tidak valid. Batas percobaan tercapai; sesi dibatalkan.")
            remaining = 5 - new_attempts
            raise ValueError(f"Format PIN harus 4 digit angka. Sisa percobaan: {remaining} kali.")

        # Verify hashed PIN
        is_valid = verify_pin(clean_pin, session.pin_salt, session.pin_hash)
        if not is_valid:
            new_attempts = session.failed_attempts + 1
            auto_burn = (new_attempts >= 5)
            await self.handshake_repo.record_failed_attempt(session.id, new_attempts, auto_burn=auto_burn)
            if auto_burn:
                raise ValueError("PIN salah. Batas 5 kali percobaan tercapai. Sesi telah dibatalkan demi keamanan.")
            remaining = 5 - new_attempts
            raise ValueError(f"PIN salah. Sisa percobaan: {remaining} kali.")

        # Successfully claimed
        claimed = await self.handshake_repo.claim_session(session.id)
        session_token = generate_session_token(session.id, self.secret_key)

        return ClaimHandshakeResultDTO(
            handshake_id=session.id,
            session_token=session_token,
            soap_bundle=session.encrypted_soap_payload,
            expires_at=session.expires_at,
        )
