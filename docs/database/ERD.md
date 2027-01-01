# Entity Relationship Diagram (ERD) — BantuSehat

> Dihasilkan otomatis dari `scripts/setup_supabase_db.sql` dan `scripts/migration_*.sql` oleh [`scripts/generate_erd.py`](../../scripts/generate_erd.py).
> Total tabel terdeteksi: **51** | Relasi foreign key: **66**.

```mermaid
erDiagram
    community_comments ||--o{ community_comment_likes : "id"
    community_comments ||--o{ community_comment_reports : "id"
    community_dm_threads ||--o{ community_dm_messages : "id"
    community_members ||--o{ community_audit : "user_id"
    community_members ||--o{ community_comment_likes : "user_id"
    community_members ||--o{ community_comment_reports : "user_id"
    community_members ||--o{ community_comments : "user_id"
    community_members ||--o{ community_dm_blocks : "user_id"
    community_members ||--o{ community_dm_messages : "user_id"
    community_members ||--o{ community_dm_threads : "user_id"
    community_members ||--o{ community_follows : "user_id"
    community_members ||--o{ community_likes : "user_id"
    community_members ||--o{ community_posts : "user_id"
    community_members ||--o{ community_reports : "user_id"
    community_members ||--o{ community_saves : "user_id"
    community_members ||--o{ consultation_appointments : "user_id"
    community_members ||--o{ doctor_slots : "user_id"
    community_posts ||--o{ community_comments : "id"
    community_posts ||--o{ community_likes : "id"
    community_posts ||--o{ community_reports : "id"
    community_posts ||--o{ community_saves : "id"
    consultation_appointments ||--o{ consultation_notification_dispatches : "id"
    consultation_appointments ||--o{ soap_session_shares : "id"
    consultations ||--o{ consultation_messages : "id"
    consultations ||--o{ lab_records : "id"
    consultations ||--o{ skin_records : "id"
    consultations ||--o{ soap_records : "id"
    consultations ||--o{ wound_records : "id"
    doctor_slots ||--o{ consultation_appointments : "id"
    patient_dose_occurrences ||--o{ patient_dose_corrections : "id"
    patient_reminders ||--o{ patient_adherence_logs : "id"
    patient_reminders ||--o{ patient_dose_occurrences : "id"
    patient_reminders ||--o{ patient_reminder_telegram_dispatches : "id"
    patient_reminders ||--o{ patient_web_push_dispatches : "id"
    patient_web_push_subscriptions ||--o{ patient_web_push_dispatches : "id"
    profiles ||--o{ consultations : "id"
    profiles ||--o{ doctor_soap_copies : "id"
    profiles ||--o{ lab_records : "id"
    profiles ||--o{ skin_records : "id"
    profiles ||--o{ soap_group_members : "id"
    profiles ||--o{ soap_groups : "id"
    profiles ||--o{ soap_records : "id"
    profiles ||--o{ soap_session_shares : "id"
    profiles ||--o{ soap_share_bundles : "id"
    profiles ||--o{ soap_shares : "id"
    profiles ||--o{ telegram_link_tokens : "id"
    profiles ||--o{ wound_records : "id"
    screening_modules ||--o{ screening_outcomes : "id"
    screening_modules ||--o{ screening_questions : "id"
    screening_modules ||--o{ screening_rules : "id"
    soap_groups ||--o{ soap_group_members : "id"
    soap_records ||--o{ soap_group_members : "id"
    soap_records ||--o{ soap_session_shares : "id"
    soap_records ||--o{ soap_shares : "id"
    users ||--o{ community_members : "id"
    users ||--o{ consultation_notification_dispatches : "id"
    users ||--o{ patient_adherence_logs : "id"
    users ||--o{ patient_doctor_handshakes : "id"
    users ||--o{ patient_dose_corrections : "id"
    users ||--o{ patient_dose_occurrences : "id"
    users ||--o{ patient_measurement_records : "id"
    users ||--o{ patient_privacy_consents : "id"
    users ||--o{ patient_reminder_telegram_dispatches : "id"
    users ||--o{ patient_reminders : "id"
    users ||--o{ patient_screening_records : "id"
    users ||--o{ patient_web_push_subscriptions : "id"
    ai_provider_keys {
        uuid id PK
        text provider
        text label
        text key_ciphertext
        text key_hash
        text key_hint
        text status
        integer priority
        timestamptz cooldown_until
        integer consecutive_failures
        integer last_error_code
        timestamptz last_error_at
        text _more_columns_3
    }
    app_download_links {
        text platform
        text apk_url
        text releases_url
        boolean is_active
        timestamptz updated_at
    }
    app_feature_flags {
        text key
        boolean enabled
        text description
        timestamptz updated_at
    }
    community_audit {
        bigint id PK
        uuid actor_id
        text action
        uuid target_id
        text detail
        timestamptz created_at
    }
    community_comment_likes {
        uuid comment_id
        uuid user_id
        timestamptz created_at
    }
    community_comment_reports {
        uuid id PK
        uuid reporter_id
        uuid comment_id
        text reason
        text status
        uuid reviewed_by
        timestamptz reviewed_at
        timestamptz created_at
    }
    community_comments {
        uuid id PK
        uuid post_id
        uuid author_id
        text body
        timestamptz hidden_at
        timestamptz created_at
    }
    community_dm_blocks {
        uuid blocker_id
        uuid blocked_id
        timestamptz created_at
    }
    community_dm_messages {
        uuid id PK
        uuid thread_id
        uuid sender_id
        uuid client_nonce
        text body
        timestamptz created_at
        timestamptz read_at
    }
    community_dm_threads {
        uuid id PK
        uuid member_low
        uuid member_high
        uuid requested_by
        text status
        timestamptz last_message_at
        text last_message_preview
        uuid last_message_sender_id
        integer unread_low
        integer unread_high
        timestamptz created_at
        timestamptz updated_at
    }
    community_follows {
        uuid follower_id
        uuid followed_id
        timestamptz created_at
    }
    community_likes {
        uuid post_id
        uuid user_id
        timestamptz created_at
    }
    community_members {
        uuid user_id
        text display_name
        text bio
        text role
        text doctor_status
        text specialty
        text license_reference
        text proof_path
        text verification_note
        timestamptz created_at
        timestamptz updated_at
        text (role
    }
    community_posts {
        uuid id PK
        uuid author_id
        text caption
        boolean anonymous
        text image_path
        timestamptz hidden_at
        timestamptz created_at
        timestamptz updated_at
    }
    community_reports {
        uuid id PK
        uuid reporter_id
        uuid post_id
        text reason
        text status
        uuid reviewed_by
        timestamptz reviewed_at
        timestamptz created_at
    }
    community_saves {
        uuid post_id
        uuid user_id
        timestamptz created_at
    }
    consultation_appointments {
        uuid id PK
        uuid slot_id
        uuid patient_id
        uuid doctor_id
        text status
        text note
        text doctor_note
        text daily_room_name
        timestamptz daily_room_expires_at
        timestamptz created_at
        timestamptz updated_at
    }
    consultation_messages {
        uuid id PK
        uuid consultation_id
        text sender
        text message_text
        jsonb citation_metadata
        jsonb interaction_metadata
        timestamptz created_at
    }
    consultation_notification_dispatches {
        uuid id PK
        uuid appointment_id
        uuid recipient_id
        text channel
        text destination_key
        text phase
        text status
        timestamptz updated_at
    }
    consultations {
        uuid id PK
        uuid user_id
        text chief_complaint
        triage_urgency urgency
        boolean is_emergency
        integer duration_days
        integer pain_scale
        jsonb soap_note
        jsonb cited_sources
        timestamptz created_at
        timestamptz updated_at
    }
    doctor_slots {
        uuid id PK
        uuid doctor_id
        timestamptz starts_at
        timestamptz ends_at
        boolean is_open
        timestamptz created_at
    }
    doctor_soap_copies {
        uuid id PK
        uuid doctor_id
        uuid source_record_id
        jsonb snapshot
        timestamptz saved_at
    }
    healthcare_facilities {
        uuid id PK
        text name
        facility_type type
        boolean is_24_hours
        boolean has_emergency_room
        text phone_number
        text address
        text city
        double latitude
        double longitude
        boolean verified_bpom
        text source
        text _more_columns_4
    }
    lab_records {
        uuid id PK
        uuid user_id
        uuid consultation_id
        text test_name
        varchar_20 loinc_code
        numeric extracted_value
        varchar_30 unit
        numeric ref_min
        numeric ref_max
        lab_value_status status
        boolean is_user_edited
        timestamptz created_at
    }
    medical_knowledge {
        uuid id PK
        text disease_name
        varchar_10 icd_10_code
        varchar_50 topic_category
        text content_chunk
        text source_title
        text source_chapter
        int page_number
        text source_url
        text license
        varchar_64 content_hash
        vector_768 embedding
        text _more_columns_7
    }
    medicines {
        bigserial id PK
        text generic_name
        text brand_names
        drug_classification drug_class
        text indication
        text standard_dosage
        text contraindications
        text warnings
        text online_search_query
        boolean is_prescription_required
        boolean is_verified
        text bpom_registration_number
        text _more_columns_8
    }
    patient_adherence_logs {
        uuid id PK
        uuid reminder_id
        uuid patient_id
        text scheduled_time
        timestamptz recorded_at
        text action
        timestamptz created_at
    }
    patient_doctor_handshakes {
        uuid id PK
        uuid patient_id
        varchar_128 pin_hash
        varchar_32 pin_salt
        int failed_attempts
        jsonb encrypted_soap_payload
        jsonb prescribed_medications
        text doctor_notes
        handshake_status status
        timestamptz created_at
        timestamptz expires_at
    }
    patient_dose_corrections {
        uuid id PK
        uuid occurrence_id
        uuid patient_id
        text previous_status
        text next_status
        text source
        timestamptz changed_at
    }
    patient_dose_occurrences {
        uuid id PK
        uuid patient_id
        uuid reminder_id
        date scheduled_date
        text scheduled_time
        text status
        timestamptz taken_at
        timestamptz updated_at
    }
    patient_measurement_records {
        uuid id PK
        uuid user_id
        text instrument_id
        text source_type
        timestamptz measured_at
        text protocol_version
        text algorithm_version
        text quality_status
        jsonb result
        jsonb metadata
        timestamptz created_at
        when case
        text _more_columns_5
    }
    patient_privacy_consents {
        bigint id PK
        uuid user_id
        text notice_version
        text event_type
        boolean privacy_notice_accepted
        boolean health_data_processing_accepted
        boolean ai_processing_acknowledged
        text (event_type
        privacy_notice_accepted and
        event_type or
        timestamptz accepted_at
    }
    patient_reminder_telegram_dispatches {
        uuid id PK
        uuid reminder_id
        uuid patient_id
        date scheduled_date
        text scheduled_time
        bigint telegram_chat_id
        bigint telegram_message_id
        text status
        text error_detail
        timestamptz sent_at
    }
    patient_reminders {
        uuid id PK
        uuid patient_id
        text title
        text reminder_type
        text dosage_instructions
        jsonb scheduled_times
        date start_date
        date end_date
        boolean is_active
        text source
        timestamptz created_at
        timestamptz updated_at
    }
    patient_screening_records {
        uuid id PK
        uuid user_id
        text module_id
        text module_version
        text catalog_source
        text module_title
        text category
        text risk_level
        integer score
        jsonb answers
        jsonb triggered_rules
        text red_flags
        text _more_columns_7
    }
    patient_web_push_dispatches {
        uuid id PK
        uuid subscription_id
        uuid reminder_id
        date scheduled_date
        text scheduled_time
        text phase
        text status
        timestamptz updated_at
    }
    patient_web_push_subscriptions {
        uuid id PK
        uuid patient_id
        text endpoint
        text p256dh
        text auth_secret
        timestamptz created_at
    }
    profiles {
        uuid id PK
        text full_name
        text account_label
        date birth_date
        text gender
        text allergies
        text chronic_conditions
        text emergency_contact
        timestamptz created_at
        timestamptz updated_at
    }
    screening_modules {
        varchar_64 id PK
        text title
        text category
        text icon
        varchar_16 version
        varchar_32 review_status
        jsonb sources
        jsonb scoring
        text disclaimer
        boolean is_active
        int display_order
        timestamptz created_at
        text _more_columns_1
    }
    screening_outcomes {
        varchar_64 module_id
        varchar_32 risk_level
        text title
        text message
        jsonb next_steps
        jsonb handoff_targets
    }
    screening_questions {
        varchar_64 id PK
        varchar_64 module_id
        int step_order
        text text_doctor_style
        text text_plain
        text why_asked
        varchar_16 question_type
        jsonb options
        jsonb show_if
        varchar_32 handoff
        boolean is_critical_red_flag
        timestamptz created_at
    }
    screening_rules {
        varchar_64 id PK
        varchar_64 module_id
        jsonb conditions
        varchar_32 risk_level
        int points
        text explanation
        boolean is_red_flag
        varchar_32 handoff_target
        jsonb handoff_targets
        timestamptz created_at
    }
    skin_records {
        uuid id PK
        uuid user_id
        uuid consultation_id
        text predicted_class
        numeric_5 confidence
        lesion_risk_level risk_level
        text image_path
        text gradcam_path
        text focus_overlay_path
        timestamptz created_at
    }
    soap_group_members {
        uuid record_id
        uuid group_id
        uuid patient_id
        text title_ciphertext
        timestamptz added_at
    }
    soap_groups {
        uuid id PK
        uuid patient_id
        text name_ciphertext
        timestamptz created_at
        timestamptz updated_at
    }
    soap_records {
        uuid id PK
        uuid user_id
        uuid consultation_id
        text record_number
        jsonb record_payload
        varchar_64 integrity_hash_sha256
        text verification_url
        timestamptz created_at
    }
    soap_session_shares {
        uuid appointment_id
        uuid record_id
        uuid patient_id
        uuid doctor_id
        timestamptz sent_at
    }
    soap_share_bundles {
        uuid id PK
        uuid patient_id
        varchar_64 token_hash
        uuid record_ids
        jsonb share_options
        timestamptz created_at
        timestamptz revoked_at
    }
    soap_shares {
        uuid id PK
        uuid record_id
        uuid patient_id
        varchar_64 token_hash
        timestamptz created_at
        timestamptz revoked_at
    }
    telegram_link_tokens {
        text token_hash
        uuid user_id
        timestamptz expires_at
        timestamptz used_at
        timestamptz created_at
    }
    wound_records {
        uuid id PK
        uuid user_id
        uuid consultation_id
        text wound_type
        wound_healing_phase healing_phase
        int estimated_healing_min_days
        int estimated_healing_max_days
        boolean infection_signs
        jsonb first_aid_steps
        text image_path
        boolean tetanus_risk
        text emergency_level
        text _more_columns_2
    }
```
