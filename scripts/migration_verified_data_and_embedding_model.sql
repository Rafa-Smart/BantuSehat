-- Fail closed on legacy vectors and unprovenanced catalog entries.
-- Apply this before re-embedding / importing records from an authoritative source.

alter table public.medical_knowledge
  add column if not exists embedding_model text,
  add column if not exists clinical_review_status text not null default 'unreviewed',
  add column if not exists clinical_reviewed_at timestamptz,
  add column if not exists clinical_reviewed_by text,
  add column if not exists clinical_review_notes text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'medical_knowledge_review_status_check') then
    alter table public.medical_knowledge
      add constraint medical_knowledge_review_status_check
      check (clinical_review_status in ('unreviewed', 'approved', 'rejected'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'medical_knowledge_approved_review_metadata_check') then
    alter table public.medical_knowledge
      add constraint medical_knowledge_approved_review_metadata_check
      check (clinical_review_status <> 'approved'
        or (clinical_reviewed_at is not null and nullif(btrim(clinical_reviewed_by), '') is not null));
  end if;
end;
$$;

-- A newly added status column defaults all legacy corpus rows to unreviewed.

drop policy if exists "Public read medical knowledge" on public.medical_knowledge;
create policy "Public read medical knowledge" on public.medical_knowledge
  for select using (clinical_review_status = 'approved');
drop policy if exists "Restrict medical knowledge to reviewed rows" on public.medical_knowledge;
create policy "Restrict medical knowledge to reviewed rows" on public.medical_knowledge
  as restrictive for select to anon, authenticated
  using (clinical_review_status = 'approved');

alter table public.medicines
  add column if not exists is_verified boolean not null default false,
  add column if not exists bpom_registration_number text,
  add column if not exists source_url text,
  add column if not exists clinical_source_url text,
  add column if not exists verified_at timestamptz,
  add column if not exists registration_expires_at date,
  add column if not exists embedding_model text;

alter table public.healthcare_facilities
  add column if not exists is_verified boolean not null default false,
  add column if not exists source_url text,
  add column if not exists verified_at timestamptz;

create index if not exists idx_medicines_verified_recent
  on public.medicines (verified_at desc)
  where is_verified is true;

-- Do not let direct anon/authenticated PostgREST reads bypass the application
-- provenance filter. Unverified, stale, or inconsistently classified products
-- must not be visible through the public catalog table or invoker RPCs.
drop policy if exists "Public read medicines catalog" on public.medicines;
create policy "Public read medicines catalog" on public.medicines
  for select using (
    is_verified = true
    and nullif(trim(bpom_registration_number), '') is not null
    and source_url ~* '^https://cekbpom\.pom\.go\.id/[^?#]+'
    and clinical_source_url ~* '^https://([A-Za-z0-9-]+\.)*(kemkes\.go\.id|pionas\.pom\.go\.id)(/|[?#]|$)'
    and verified_at between now() - interval '90 days' and now()
    and registration_expires_at > current_date
    and (
      (drug_class = 'Keras' and is_prescription_required = true)
      or (drug_class in ('Bebas', 'Bebas Terbatas') and is_prescription_required = false)
    )
  );

-- Restrictive policy is also needed because PostgreSQL combines permissive
-- policies with OR. This guard cannot be bypassed by another permissive policy.
drop policy if exists "Verified medicine provenance guard" on public.medicines;
create policy "Verified medicine provenance guard" on public.medicines
  as restrictive for select to anon, authenticated using (
    is_verified = true
    and nullif(trim(bpom_registration_number), '') is not null
    and source_url ~* '^https://cekbpom\.pom\.go\.id/[^?#]+'
    and clinical_source_url ~* '^https://([A-Za-z0-9-]+\.)*(kemkes\.go\.id|pionas\.pom\.go\.id)(/|[?#]|$)'
    and verified_at between now() - interval '90 days' and now()
    and registration_expires_at > current_date
    and (
      (drug_class = 'Keras' and is_prescription_required = true)
      or (drug_class in ('Bebas', 'Bebas Terbatas') and is_prescription_required = false)
    )
  );

-- Existing facility rows and medication entries remain hidden from trusted
-- results until a human/import pipeline supplies current source metadata.
update public.healthcare_facilities
set is_verified = false, source_url = null, verified_at = null;

drop function if exists public.match_medical_guidelines(vector, float, integer, text);
create or replace function public.match_medical_guidelines (
  query_embedding vector(768),
  match_threshold float default 0.65,
  match_count int default 5,
  filter_topic text default null,
  filter_embedding_model text default 'gemini-embedding-001'
)
returns table (
  id uuid,
  disease_name text,
  icd_10_code varchar(10),
  topic_category varchar(50),
  content_chunk text,
  source_title text,
  source_chapter text,
  page_number int,
  source_url text,
  similarity float
)
language sql stable parallel safe
security definer
set search_path = ''
as $$
  select
    mk.id,
    mk.disease_name,
    mk.icd_10_code,
    mk.topic_category,
    mk.content_chunk,
    mk.source_title,
    mk.source_chapter,
    mk.page_number,
    mk.source_url,
    1 - (mk.embedding OPERATOR(public.<=>) query_embedding) as similarity
  from public.medical_knowledge mk
  where mk.embedding_model = filter_embedding_model
    and mk.clinical_review_status = 'approved'
    and (filter_topic is null or mk.topic_category = filter_topic)
    and 1 - (mk.embedding OPERATOR(public.<=>) query_embedding) >= match_threshold
  order by mk.embedding OPERATOR(public.<=>) query_embedding asc
  limit match_count;
$$;

grant execute on function public.match_medical_guidelines(vector, float, integer, text, text)
  to anon, authenticated;

create index if not exists idx_medical_knowledge_model_topic
  on public.medical_knowledge (embedding_model, topic_category);

create or replace function public.find_nearby_healthcare_facilities (
  user_latitude double precision,
  user_longitude double precision,
  radius_km double precision,
  requested_type public.facility_type default null
)
returns table (
  id uuid,
  name text,
  type public.facility_type,
  is_24_hours boolean,
  has_emergency_room boolean,
  phone_number text,
  address text,
  city text,
  latitude double precision,
  longitude double precision,
  source text,
  source_url text,
  is_verified boolean,
  verified_at timestamptz,
  distance_km double precision
)
language sql stable security definer
set search_path = ''
as $$
  with candidates as (
    select f.*,
      2 * 6371.0088 * asin(sqrt(least(1.0,
        power(sin(radians(f.latitude - user_latitude) / 2), 2) +
        cos(radians(user_latitude)) * cos(radians(f.latitude)) *
        power(sin(radians(f.longitude - user_longitude) / 2), 2)
      ))) as computed_distance
    from public.healthcare_facilities f
    where f.is_verified = true
    and f.source_url ~* '^https://([A-Za-z0-9-]+\.)*kemkes\.go\.id/[^?#]+'
      and f.verified_at >= now() - interval '180 days'
      and user_latitude between -90 and 90
      and user_longitude between -180 and 180
      and radius_km between 1 and 100
      and (requested_type is null or f.type = requested_type)
  )
  select id, name, type, is_24_hours, has_emergency_room, phone_number, address,
    city, latitude, longitude, source, source_url, is_verified, verified_at,
    computed_distance as distance_km
  from candidates
  where computed_distance <= radius_km
  order by computed_distance
  limit 100;
$$;

revoke all on function public.find_nearby_healthcare_facilities(double precision, double precision, double precision, public.facility_type)
  from public;
grant execute on function public.find_nearby_healthcare_facilities(double precision, double precision, double precision, public.facility_type)
  to anon, authenticated;
