from functools import lru_cache
from app.infrastructure.database.supabase_client import SupabaseClient
from app.infrastructure.database.supabase_medicine_repository import SupabaseMedicineRepository
from app.infrastructure.database.supabase_triage_repository import SupabaseTriageRepository
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.application.use_cases.search_medicines import SearchMedicinesUseCase

@lru_cache()
def get_supabase_client() -> SupabaseClient:
    return SupabaseClient()

def get_triage_repository() -> SupabaseTriageRepository:
    client = get_supabase_client()
    return SupabaseTriageRepository(client)

def get_medicine_repository() -> SupabaseMedicineRepository:
    client = get_supabase_client()
    return SupabaseMedicineRepository(client)

def get_triage_use_case() -> EvaluateTriageUseCase:
    repo = get_triage_repository()
    return EvaluateTriageUseCase(repo)

def get_search_medicines_use_case() -> SearchMedicinesUseCase:
    repo = get_medicine_repository()
    return SearchMedicinesUseCase(repo)
