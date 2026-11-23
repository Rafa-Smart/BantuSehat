from datetime import datetime, timezone
from app.domain.entities.doctor_handshake import HandshakeStatus
from app.domain.repositories.base_doctor_handshake_repository import BaseDoctorHandshakeRepository
from app.application.dtos.handshake_dtos import CompleteHandshakeDTO, CompleteHandshakeResultDTO
from app.application.services.handshake_crypto import verify_session_token


class CompleteDoctorHandshakeSessionUseCase:
    def __init__(self, handshake_repo: BaseDoctorHandshakeRepository, secret_key: str):
        self.handshake_repo = handshake_repo
        self.secret_key = secret_key

    async def execute(self, dto: CompleteHandshakeDTO) -> CompleteHandshakeResultDTO:
        if not verify_session_token(dto.session_token, dto.handshake_id, self.secret_key):
            raise ValueError("Token sesi dokter tidak valid atau telah dimanipulasi.")

        session = await self.handshake_repo.get_session_by_id(dto.handshake_id)
        if not session:
            raise ValueError("Sesi periksa tidak ditemukan.")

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
