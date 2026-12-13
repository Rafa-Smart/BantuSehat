"""Screening composition: screening records and the Supabase screening catalog."""

from functools import lru_cache

from app.application.use_cases.screening.delete_screening_record import DeleteScreeningRecordUseCase
from app.application.use_cases.screening.get_screening_history import GetScreeningHistoryUseCase
from app.application.use_cases.screening.save_screening_record import SaveScreeningRecordUseCase
from app.composition.core import get_supabase_client
from app.infrastructure.database.supabase_screening_catalog_repository import SupabaseScreeningCatalogRepository
from app.infrastructure.database.supabase_screening_repository import SupabaseScreeningRepository


@lru_cache()
def get_screening_repository() -> SupabaseScreeningRepository:
    client = get_supabase_client()
    return SupabaseScreeningRepository(client)


@lru_cache()
def get_screening_catalog_repository() -> SupabaseScreeningCatalogRepository:
    return SupabaseScreeningCatalogRepository(get_supabase_client())


async def get_save_screening_record_use_case() -> SaveScreeningRecordUseCase:
    repo = get_screening_repository()
    return SaveScreeningRecordUseCase(repository=repo)


async def get_screening_history_use_case() -> GetScreeningHistoryUseCase:
    repo = get_screening_repository()
    return GetScreeningHistoryUseCase(repository=repo)


async def get_delete_screening_record_use_case() -> DeleteScreeningRecordUseCase:
    repo = get_screening_repository()
    return DeleteScreeningRecordUseCase(repository=repo)
