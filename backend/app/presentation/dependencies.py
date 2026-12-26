"""Presentation dependency facade re-exporting the composition root providers."""

from app.composition.core import (  # noqa: F401
    get_consume_patient_rate_limit_use_case,
    get_data_encryptor,
    get_delete_patient_account_use_case,
    get_gemini_service,
    get_knowledge_repository,
    get_manage_account_label_use_case,
    get_medical_scan_storage,
    get_patient_access,
    get_patient_consent_repository,
    get_patient_consent_use_case,
    get_patient_profile_repository,
    get_record_patient_consent_use_case,
    get_supabase_client,
    get_telegram_profile_repository,
    get_token_verifier,
    get_withdraw_patient_consent_use_case,
)
from app.composition.clinical import (  # noqa: F401
    get_clinical_chat_use_case,
    get_document_extractor,
    get_lab_repository,
    get_load_latest_clinical_chat_history_use_case,
    get_loinc_dictionary_use_case,
    get_manage_measurements_use_case,
    get_manage_medical_profile_use_case,
    get_measurement_repository,
    get_medicine_repository,
    get_normalize_lab_report_use_case,
    get_search_medicines_use_case,
    get_medicine_detail_use_case,
    get_recommend_medicines_use_case,
    get_suggest_medical_terms_use_case,
    get_triage_repository,
    get_triage_use_case,
)
from app.composition.scanners import (  # noqa: F401
    get_analyze_skin_lesion_use_case,
    get_analyze_wound_use_case,
    get_skin_classifier_gateway,
    get_skin_repository,
    get_skin_scan_history_use_case,
    get_wound_classifier_gateway,
    get_wound_repository,
    get_wound_scan_history_use_case,
)
from app.composition.radar import (  # noqa: F401
    get_facility_repository,
    get_find_nearby_facilities_use_case,
    get_geocode_address_use_case,
    get_geocoding_gateway,
    get_osm_gateway,
)
from app.composition.soap import (  # noqa: F401
    get_claim_doctor_handshake_use_case,
    get_collect_soap_evidence_use_case,
    get_complete_doctor_handshake_use_case,
    get_create_doctor_handshake_use_case,
    get_doctor_handshake_repository,
    get_doctor_handshake_status_use_case,
    get_edit_soap_record_use_case,
    get_generate_soap_narrative_use_case,
    get_generate_soap_preview_use_case,
    get_render_soap_document_use_case,
    get_save_to_soap_use_case,
    get_soap_repository,
    get_manage_soap_groups_use_case,
    get_soap_group_chat_context_resolver,
    get_soap_share_bundle_use_case,
    get_soap_share_use_case,
)
from app.composition.community import (  # noqa: F401
    get_community_store,
    get_consultation_video_service,
    get_session_bootstrap_use_case,
)
from app.composition.notifications import (  # noqa: F401
    get_consultation_notification_dispatcher,
    get_manage_dose_state_use_case,
    get_manage_emergency_sos_use_case,
    get_manage_web_notifications_use_case,
    get_reminder_repository,
    get_sync_patient_reminders_use_case,
    get_telegram_notifications_use_case,
)
from app.composition.screening import (  # noqa: F401
    get_delete_screening_record_use_case,
    get_save_screening_record_use_case,
    get_screening_catalog_repository,
    get_screening_history_use_case,
    get_screening_repository,
)
from app.composition.health import (  # noqa: F401
    get_check_system_readiness_use_case,
)
from app.composition.media import (  # noqa: F401
    get_image_inspector,
)
