begin;

-- Read-only contract probe used by backend /ready. It exposes schema booleans
-- and aggregate provenance-qualified catalog counts, never patient data. It is
-- executable by the backend service role, never by browser/mobile clients.
create or replace function public.healty_readiness_check()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select pg_catalog.jsonb_build_object(
    'profiles', pg_catalog.to_regclass('public.profiles') is not null,
    'patient_privacy_consents', pg_catalog.to_regclass('public.patient_privacy_consents') is not null,
    'privacy_consent_service_permissions',
      pg_catalog.has_table_privilege('service_role', 'public.patient_privacy_consents', 'select,insert')
      and pg_catalog.has_sequence_privilege('service_role', 'public.patient_privacy_consents_id_seq', 'usage,select'),
    'consultations', pg_catalog.to_regclass('public.consultations') is not null,
    'triage_unknown_urgency', exists (
      select 1 from pg_catalog.pg_enum e
      join pg_catalog.pg_type t on t.oid = e.enumtypid
      join pg_catalog.pg_namespace n on n.oid = t.typnamespace
      where n.nspname = 'public' and t.typname = 'triage_urgency'
        and e.enumlabel = 'unknown'
    ),
    'triage_unknown_default', exists (
      select 1 from pg_catalog.pg_attribute a
      join pg_catalog.pg_attrdef d
        on d.adrelid = a.attrelid and d.adnum = a.attnum
      where a.attrelid = pg_catalog.to_regclass('public.consultations')
        and a.attname = 'urgency' and not a.attisdropped
        and pg_catalog.pg_get_expr(d.adbin, d.adrelid) like '%unknown%'
    ),
    'triage_legacy_low_acuity_revoked', not exists (
      select 1 from public.consultations
      where urgency::text in ('green', 'yellow')
    ),
    'consultation_messages', pg_catalog.to_regclass('public.consultation_messages') is not null,
    'consultation_interaction_metadata', exists (
      select 1 from pg_catalog.pg_attribute
      where attrelid = pg_catalog.to_regclass('public.consultation_messages')
        and attname = 'interaction_metadata' and not attisdropped
    ),
    'lab_records', pg_catalog.to_regclass('public.lab_records') is not null,
    'patient_reminders', pg_catalog.to_regclass('public.patient_reminders') is not null,
    'patient_adherence_logs', pg_catalog.to_regclass('public.patient_adherence_logs') is not null,
    'patient_reminders_rls', coalesce((
      select c.relrowsecurity
      from pg_catalog.pg_class c
      where c.oid = pg_catalog.to_regclass('public.patient_reminders')
    ), false),
    'patient_adherence_logs_rls', coalesce((
      select c.relrowsecurity
      from pg_catalog.pg_class c
      where c.oid = pg_catalog.to_regclass('public.patient_adherence_logs')
    ), false),
    'patient_reminders_owner_policy', exists (
      select 1 from pg_catalog.pg_policies
      where schemaname = 'public'
        and tablename = 'patient_reminders'
        and policyname = 'patient_reminders_owner'
        and cmd = 'ALL'
    ),
    'patient_adherence_logs_owner_policy', exists (
      select 1 from pg_catalog.pg_policies
      where schemaname = 'public'
        and tablename = 'patient_adherence_logs'
        and policyname = 'patient_adherence_logs_owner'
        and cmd = 'ALL'
    ),
    'skin_records', pg_catalog.to_regclass('public.skin_records') is not null,
    'wound_records', pg_catalog.to_regclass('public.wound_records') is not null,
    'soap_records', pg_catalog.to_regclass('public.soap_records') is not null,
    'medical_knowledge', pg_catalog.to_regclass('public.medical_knowledge') is not null,
    'medicines', pg_catalog.to_regclass('public.medicines') is not null,
    'healthcare_facilities', pg_catalog.to_regclass('public.healthcare_facilities') is not null,
    'pgvector', exists (
      select 1 from pg_catalog.pg_extension where extname = 'vector'
    ),
    'medical_scans_bucket', exists (
      select 1 from storage.buckets
       where id = 'medical-scans' and public = false
    ),
    'medical_rag_rpc', exists (
      select 1 from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'match_medical_guidelines'
    ),
    'medicine_search_rpc', exists (
      select 1 from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'hybrid_search_medicines'
    ),
    'facility_search_rpc', exists (
      select 1 from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'find_nearby_healthcare_facilities'
    ),
    'patient_rate_limit_rpc', exists (
      select 1 from pg_catalog.pg_proc p
      join pg_catalog.pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.proname = 'consume_patient_api_rate_limit'
    ),
    'patient_rate_limit_pharmacy_bucket', coalesce(
      pg_catalog.strpos(
        pg_catalog.pg_get_functiondef(pg_catalog.to_regprocedure(
          'public.consume_patient_api_rate_limit(uuid, text, integer, integer)'
        )),
        'pharmacy_search'
      ) > 0,
      false
    ),
    'product_data_probe', true,
    'approved_rag_chunks', (
      select count(*)
      from public.medical_knowledge mk
      where mk.clinical_review_status = 'approved'
        and mk.clinical_reviewed_at is not null
        and nullif(btrim(mk.clinical_reviewed_by), '') is not null
        and mk.embedding_model = 'gemini-embedding-001'
        and mk.embedding is not null
        and mk.page_number > 0
        and nullif(btrim(mk.source_title), '') is not null
        and nullif(btrim(mk.source_chapter), '') is not null
        and nullif(btrim(mk.content_chunk), '') is not null
        and mk.source_url ~* '^https://([A-Za-z0-9-]+\.)*(kemkes\.go\.id|pionas\.pom\.go\.id|who\.int|medlineplus\.gov)(/|[?#]|$)'
    ),
    'verified_medicine_count', (
      select count(*)
      from public.medicines m
      where m.is_verified is true
        and nullif(btrim(m.bpom_registration_number), '') is not null
        and m.source_url ~* '^https://cekbpom\.pom\.go\.id/[^?#]+'
        and m.clinical_source_url ~* '^https://([A-Za-z0-9-]+\.)*(kemkes\.go\.id|pionas\.pom\.go\.id)(/|[?#]|$)'
        and m.verified_at between now() - interval '90 days' and now()
        and m.registration_expires_at > current_date
        and (
          (m.drug_class = 'Keras' and m.is_prescription_required is true)
          or (m.drug_class in ('Bebas', 'Bebas Terbatas') and m.is_prescription_required is false)
        )
    ),
    'verified_facility_count', (
      select count(*)
      from public.healthcare_facilities f
      where f.is_verified is true
        and f.source_url ~* '^https://([A-Za-z0-9-]+\.)*kemkes\.go\.id/[^?#]+'
        and f.verified_at between now() - interval '180 days' and now()
        and nullif(btrim(f.name), '') is not null
        and nullif(btrim(f.address), '') is not null
        and f.latitude between -90 and 90
        and f.longitude between -180 and 180
    )

  );
$$;

revoke all on function public.healty_readiness_check() from public, anon, authenticated;
grant execute on function public.healty_readiness_check() to service_role;

commit;
