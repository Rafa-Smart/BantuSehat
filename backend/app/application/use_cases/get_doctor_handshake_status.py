from datetime import datetime, timezone
from app.domain.entities.doctor_handshake import HandshakeStatus
from app.domain.repositories.base_doctor_handshake_repository import BaseDoctorHandshakeRepository
from app.application.dtos.handshake_dtos import HandshakeStatusResultDTO


class GetDoctorHandshakeStatusUseCase:
    def __init__(self, handshake_repo: BaseDoctorHandshakeRepository):
        self.handshake_repo = handshake_repo

    async def execute(self, session_id: str, patient_id: str) -> HandshakeStatusResultDTO:
        session = await self.handshake_repo.get_session_by_id(session_id)
        if not session or session.patient_id != patient_id:
            raise ValueError("Sesi periksa tidak ditemukan.")

        now = datetime.now(timezone.utc)
        expired = session.is_expired(now)
        current_status = session.status

        if expired and current_status == HandshakeStatus.PENDING:
            await self.handshake_repo.mark_expired(session.id)
            current_status = HandshakeStatus.EXPIRED

        return HandshakeStatusResultDTO(
            handshake_id=session.id,
            status=current_status.value,
            is_expired=expired,
            prescribed_medications=session.prescribed_medications,
            doctor_notes=session.doctor_notes,
        )
