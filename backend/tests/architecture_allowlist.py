"""Ratchet baseline for test_ponytail_architecture; later tasks only remove entries."""

FUNCTION_LENGTH_ALLOWLIST: dict[str, int] = {
    "app/application/services/community/comments_mixin.py::CommunityCommentsMixin.list_comments": 63,
    "app/application/services/community/posts_mixin.py::CommunityPostsMixin._hydrate_posts": 72,
    "app/application/use_cases/dispatch_consultation_notifications.py::DispatchConsultationNotificationsUseCase.dispatch_due": 83,
    "app/application/use_cases/evaluate_triage.py::EvaluateTriageUseCase.execute": 86,
    "app/application/use_cases/find_nearby_facilities.py::FindNearbyFacilitiesUseCase._generate_bpom_medicine_links": 79,
    "app/application/use_cases/find_nearby_facilities.py::FindNearbyFacilitiesUseCase.execute": 132,
    "app/application/use_cases/manage_emergency_sos.py::ManageEmergencySosUseCase.trigger_sos_alert": 66,
    "app/application/use_cases/manage_emergency_sos.py::ManageEmergencySosUseCase.upsert_contacts_and_settings": 67,
    "app/application/use_cases/manage_measurements.py::validate_instrument_result": 64,
    "app/application/use_cases/manage_telegram_notifications.py::ManageTelegramNotificationsUseCase.dispatch_due_reminders": 104,
    "app/application/use_cases/manage_telegram_notifications.py::ManageTelegramNotificationsUseCase.link_telegram": 68,
    "app/application/use_cases/normalize_lab_report.py::NormalizeLabReportUseCase.execute": 89,
    "app/application/use_cases/screening/screening_engine.py::ScreeningEngine._evaluate_answered_subset": 116,
    "app/application/use_cases/screening/screening_engine.py::ScreeningEngine.evaluate_condition": 70,
    "app/application/use_cases/sync_patient_reminders.py::SyncPatientRemindersUseCase.execute": 88,
    "app/infrastructure/ai/gemini_clinical_service.py::GeminiClinicalService.generate_clinical_response": 108,
    "app/infrastructure/ai/gemini_clinical_service.py::GeminiClinicalService.generate_lab_interpretation": 117,
    "app/infrastructure/ai/groq_clinical_service.py::GroqClinicalService._call_groq_chat": 71,
    "app/infrastructure/database/supabase_client.py::SupabaseClient.list_owned_storage_objects": 64,
    "app/infrastructure/database/supabase_lab_repository.py::SupabaseLabRepository.get_user_lab_history": 79,
    "app/infrastructure/database/supabase_medicine_repository.py::SupabaseMedicineRepository._map_row_to_entity": 80,
    "app/infrastructure/database/supabase_patient_profile_repository.py::SupabasePatientProfileRepository.get_medical_profile": 77,
    "app/infrastructure/database/supabase_patient_profile_repository.py::SupabasePatientProfileRepository.save_medical_profile": 72,
    "app/infrastructure/database/supabase_screening_catalog_repository.py::SupabaseScreeningCatalogRepository.load_all_modules": 93,
    "app/infrastructure/database/supabase_triage_repository.py::SupabaseTriageRepository.save_triage_session": 66,
    "app/infrastructure/database/supabase_wound_repository.py::SupabaseWoundRepository._map_row_to_record": 61,
    "app/infrastructure/external/openfda_medicine_client.py::OpenFdaMedicineClient._map_openfda_row": 61,
    "app/infrastructure/ocr/document_extractor.py::DocumentExtractor._extract_scanned_pdf_text": 80,
    "app/infrastructure/ocr/document_extractor.py::DocumentExtractor.convert_document_to_markdown": 74,
    "app/infrastructure/ocr/document_extractor.py::DocumentExtractor.parse_lab_text": 107,
    "app/infrastructure/spatial/osm_overpass_gateway.py::OsmOverpassGateway._parse_elements": 104,
}

FILE_LENGTH_ALLOWLIST: dict[str, int] = {
    "app/application/services/community/posts_mixin.py": 455,
    "app/application/use_cases/manage_telegram_notifications.py": 461,
    "app/composition/container.py": 494,
    "app/infrastructure/ai/gemini_clinical_service.py": 448,
    "app/infrastructure/ocr/document_extractor.py": 628,
}

IMPORT_ALLOWLIST: dict[str, set[str]] = {}
