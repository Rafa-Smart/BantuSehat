"""Task 12 characterization harness: the composition root's provider wiring.

For every provider re-exported by app.presentation.dependencies (the names routers and tests use),
pin: sync/async, whether it is an lru_cache singleton, whether two calls return the same object,
and the object graph it builds (types only, never configuration values). Values returned by cached
providers are rendered as SINGLETON:<provider> markers, so the golden also pins which wiring shares
which singleton, and does not depend on which concrete AI/vision gateway the environment selects.
"""

import asyncio
import inspect

import app.presentation.dependencies as deps

PROVIDERS = [
    "get_analyze_skin_lesion_use_case", "get_analyze_wound_use_case", "get_check_system_readiness_use_case",
    "get_claim_doctor_handshake_use_case", "get_clinical_chat_use_case", "get_collect_soap_evidence_use_case",
    "get_community_store", "get_complete_doctor_handshake_use_case", "get_consultation_notification_dispatcher",
    "get_consultation_video_service", "get_consume_patient_rate_limit_use_case",
    "get_create_doctor_handshake_use_case", "get_data_encryptor", "get_delete_patient_account_use_case",
    "get_delete_screening_record_use_case", "get_doctor_handshake_repository",
    "get_doctor_handshake_status_use_case", "get_document_extractor", "get_facility_repository",
    "get_find_nearby_facilities_use_case", "get_gemini_service", "get_generate_soap_narrative_use_case",
    "get_generate_soap_preview_use_case", "get_geocode_address_use_case", "get_geocoding_gateway",
    "get_image_inspector", "get_knowledge_repository", "get_lab_repository",
    "get_load_latest_clinical_chat_history_use_case", "get_loinc_dictionary_use_case",
    "get_manage_account_label_use_case", "get_manage_dose_state_use_case", "get_manage_emergency_sos_use_case",
    "get_manage_measurements_use_case", "get_manage_medical_profile_use_case",
    "get_manage_web_notifications_use_case", "get_measurement_repository", "get_medical_scan_storage",
    "get_medicine_repository", "get_normalize_lab_report_use_case", "get_osm_gateway", "get_patient_access",
    "get_patient_consent_repository", "get_patient_consent_use_case", "get_patient_profile_repository",
    "get_record_patient_consent_use_case", "get_reminder_repository", "get_render_soap_document_use_case",
    "get_save_screening_record_use_case", "get_save_to_soap_use_case", "get_screening_catalog_repository",
    "get_screening_history_use_case", "get_screening_repository", "get_search_medicines_use_case",
    "get_skin_classifier_gateway", "get_skin_repository", "get_skin_scan_history_use_case",
    "get_soap_repository", "get_soap_share_use_case", "get_suggest_medical_terms_use_case",
    "get_supabase_client", "get_sync_patient_reminders_use_case", "get_telegram_notifications_use_case",
    "get_telegram_profile_repository", "get_token_verifier", "get_triage_repository", "get_triage_use_case",
    "get_withdraw_patient_consent_use_case", "get_wound_classifier_gateway", "get_wound_repository",
    "get_wound_scan_history_use_case",
]


def _provider(name):
    return getattr(deps, name)


def _cached(fn):
    return hasattr(fn, "cache_clear")


def _call(fn):
    value = fn()
    if inspect.isawaitable(value):
        value = asyncio.run(value)
    return value


def _singletons():
    return {id(_call(_provider(n))): n for n in PROVIDERS if _cached(_provider(n))}


def _type(obj):
    return f"{type(obj).__module__}.{type(obj).__qualname__}"


def _shape(obj, singletons, depth):
    if id(obj) in singletons:
        return f"SINGLETON:{singletons[id(obj)]}"
    if obj is None or isinstance(obj, (bool, int, float, str, bytes)):
        return f"<{type(obj).__name__}>"
    if inspect.ismethod(obj):
        return {"bound": obj.__func__.__name__, "self": _shape(obj.__self__, singletons, depth)}
    if inspect.isfunction(obj):
        return {"function": f"{obj.__module__}.{obj.__qualname__}"}
    if isinstance(obj, (list, tuple)):
        return [_type(obj), len(obj)]
    if isinstance(obj, dict):
        return [_type(obj), sorted(map(str, obj))[:20]]
    attrs = getattr(obj, "__dict__", None)
    if depth == 0 or not attrs:
        return _type(obj)
    return {"type": _type(obj), "attrs": {k: _shape(v, singletons, depth - 1) for k, v in sorted(attrs.items())}}


def describe(name):
    fn = _provider(name)
    out = {
        "async": inspect.iscoroutinefunction(fn),
        "cached": _cached(fn),
    }
    singletons = _singletons()
    first, second = _call(fn), _call(fn)
    out["same_object_twice"] = first is second
    out["shape"] = (f"SINGLETON:{name}" if out["cached"]
                    else _shape(first, {k: v for k, v in singletons.items()}, 3))
    return out
