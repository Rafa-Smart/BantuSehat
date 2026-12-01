from datetime import datetime, timezone
from app.domain.entities.doctor_handshake import HandshakeStatus
from app.domain.repositories.base_doctor_handshake_repository import BaseDoctorHandshakeRepository
from app.application.dtos.handshake_dtos import CompleteHandshakeDTO, CompleteHandshakeResultDTO
from app.application.services.handshake_crypto import verify_session_token


class CompleteDoctorHandshakeSessionUseCase:
    def __init__(self, handshake_repo: BaseDoctorHandshakeRepository):
        self.handshake_repo = handshake_repo

    async def execute(self, dto: CompleteHandshakeDTO) -> CompleteHandshakeResultDTO:
        session = await self.handshake_repo.get_session_by_id(dto.handshake_id)
        if not session:
            raise ValueError("Sesi periksa tidak ditemukan.")

        if not verify_session_token(dto.session_token, dto.handshake_id, session.pin_salt):
            raise ValueError("Token sesi dokter tidak valid atau telah dimanipulasi.")

        now = datetime.now(timezone.utc)
        if session.is_expired(now):
            await self.handshake_repo.mark_expired(session.id)
            raise ValueError("Sesi periksa telah kedaluwarsa.")

        if session.status != HandshakeStatus.CLAIMED:
            raise ValueError(f"Sesi periksa belum dibuka atau sudah selesai (status: {session.status.value}).")

        completed = await self.handshake_repo.complete_session(
            session_id=session.id,
            prescribed_medications=dto.prescribed_medications,
            doctor_notes=dto.doctor_notes,
        )

        completed_at = now.isoformat()
        return CompleteHandshakeResultDTO(
            handshake_id=session.id,
            status=HandshakeStatus.COMPLETED.value,
            completed_at=completed_at,
            prescribed_medications=dto.prescribed_medications,
        )
