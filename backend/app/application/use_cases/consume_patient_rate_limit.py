from app.domain.repositories.base_patient_rate_limit_repository import (
    BasePatientRateLimitRepository,
)


class ConsumePatientRateLimitUseCase:
    def __init__(self, repository: BasePatientRateLimitRepository):
        self._repository = repository

    async def execute(
        self, user_id: str, bucket: str, per_minute: int, per_hour: int
    ) -> int:
        return await self._repository.consume(
            user_id, bucket, per_minute, per_hour
        )
