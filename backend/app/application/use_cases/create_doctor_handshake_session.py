import uuid
from datetime import datetime, timedelta, timezone
from app.domain.entities.doctor_handshake import DoctorHandshakeSession, HandshakeStatus
from app.domain.repositories.base_doctor_handshake_repository import BaseDoctorHandshakeRepository
from app.application.dtos.handshake_dtos import CreateHandshakeDTO, CreateHandshakeResultDTO
from app.application.services.handshake_crypto import (
    generate_numeric_pin,
    generate_salt,
    hash_pin,
    sanitize_soap_for_handshake,
)


class CreateDoctorHandshakeSessionUseCase:
    def __init__(
        self,
        handshake_repo: BaseDoctorHandshakeRepository,
        public_web_url: str = "https://www.bantusehat.web.id",
    ):
        self.handshake_repo = handshake_repo
        self.public_web_url = public_web_url.rstrip("/")

    async def execute(self, dto: CreateHandshakeDTO) -> CreateHandshakeResultDTO:
        session_id = str(uuid.uuid4())
        pin = generate_numeric_pin(length=4)
        salt = generate_salt()
        pin_hashed = hash_pin(pin, salt)

        now = datetime.now(timezone.utc)
        expires_at = (now + timedelta(minutes=10)).isoformat()
        sanitized_bundle = sanitize_soap_for_handshake(dto.soap_bundle)

        session = DoctorHandshakeSession(
            id=session_id,
            patient_id=dto.patient_id,
            pin_hash=pin_hashed,
            pin_salt=salt,
            encrypted_soap_payload=sanitized_bundle,
            failed_attempts=0,
            status=HandshakeStatus.PENDING,
            created_at=now.isoformat(),
            expires_at=expires_at,
        )

        saved = await self.handshake_repo.create_session(session)

        # Keep the PIN in the fragment so it is not sent in HTTP requests or
        # referrer headers when the QR is opened.
        web_review_url = f"{self.public_web_url}/periksa#id={saved.id}&pin={pin}"
        qr_payload = web_review_url

        return CreateHandshakeResultDTO(
            handshake_id=saved.id,
            pin=pin,
            qr_payload=qr_payload,
            web_review_url=web_review_url,
            expires_at=saved.expires_at,
        )
