"""Ratchet baseline for test_ponytail_architecture; later tasks only remove entries."""

FUNCTION_LENGTH_ALLOWLIST: dict[str, int] = {
    "app/application/use_cases/evaluate_triage.py::EvaluateTriageUseCase.execute": 86,
    "app/application/use_cases/manage_measurements.py::validate_instrument_result": 64,
    "app/application/use_cases/screening/screening_engine.py::ScreeningEngine._evaluate_answered_subset": 116,
    "app/application/use_cases/screening/screening_engine.py::ScreeningEngine.evaluate_condition": 70,
    "app/infrastructure/database/supabase_client.py::SupabaseClient.list_owned_storage_objects": 64,
    "app/infrastructure/database/supabase_patient_profile_repository.py::SupabasePatientProfileRepository.get_medical_profile": 77,
    "app/infrastructure/database/supabase_patient_profile_repository.py::SupabasePatientProfileRepository.save_medical_profile": 72,
    "app/infrastructure/database/supabase_screening_catalog_repository.py::SupabaseScreeningCatalogRepository.load_all_modules": 93,
    "app/infrastructure/database/supabase_triage_repository.py::SupabaseTriageRepository.save_triage_session": 66,
    "app/infrastructure/database/supabase_wound_repository.py::SupabaseWoundRepository._map_row_to_record": 61,
}

FILE_LENGTH_ALLOWLIST: dict[str, int] = {
    "app/composition/container.py": 494,
}

IMPORT_ALLOWLIST: dict[str, set[str]] = {}
