-- ==============================================================================
-- MEDICORE AI — DATABASE SCHEMA & HIGH-PERFORMANCE RAG ARCHITECTURE
-- Disiapkan untuk: Traspac Competition 2027 (Kategori Web/Mobile)
-- Target RDBMS: PostgreSQL 15+ dengan Ekstensi pgvector di Supabase
-- Optimasi: HNSW Index Vektor (<10 ms), GIN Trigram Search, RLS UU PDP No. 27/2022
-- ==============================================================================

-- 1. EKSTENSI DATABASE
create extension if not exists "vector";      -- Pencarian semantik berkecepatan tinggi
create extension if not exists "pgcrypto";    -- Hashing & UUID generator v4
create extension if not exists "pg_trgm";     -- Fast fuzzy text matching

-- 2. TIPE ENUM KUSTOM (Menjamin Konsistensi Data Klinis)
do $$ begin
  create type triage_urgency as enum ('green', 'yellow', 'red');
exception when duplicate_object then null; end $$;

do $$ begin
  create type lab_value_status as enum ('low', 'normal', 'high', 'panic');
exception when duplicate_object then null; end $$;

do $$ begin
  create type lesion_risk_level as enum ('low', 'moderate', 'high');
exception when duplicate_object then null; end $$;

do $$ begin
  create type drug_classification as enum ('Bebas', 'Bebas Terbatas', 'Keras', 'Herbal');
exception when duplicate_object then null; end $$;

do $$ begin
  create type wound_healing_phase as enum ('inflammatory', 'proliferative', 'maturation');
exception when duplicate_object then null; end $$;

-- ==============================================================================
-- 3. TABEL DATA PENGGUNA & REKAM MEDIS PRIBADI (DILINDUNGI RLS UU PDP)
-- ==============================================================================

-- 3.1 PROFIL PENGGUNA (Terkait langsung dengan Supabase Auth)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text not null,
  birth_date date,
  gender text check (gender in ('male', 'female')),
  allergies text[] default '{}',
  chronic_conditions text[] default '{}',
  emergency_contact text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3.2 SESI KONSULTASI / ANAMNESIS
create table if not exists public.consultations (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  chief_complaint text not null,
  urgency triage_urgency default 'green' not null,
  is_emergency boolean default false not null,
  soap_note jsonb,                       -- { subjective, objective, assessment, plan }
  cited_sources jsonb default '[]'::jsonb, -- Referensi KMK 1186 yang dipakai
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3.3 RIWAYAT PERCAKAPAN (MULTI-TURN CHAT)
create table if not exists public.consultation_messages (
  id uuid default gen_random_uuid() primary key,
  consultation_id uuid references public.consultations(id) on delete cascade not null,
  sender text check (sender in ('user', 'ai')) not null,
  message_text text not null,
  citation_metadata jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

-- 3.4 RIWAYAT HASIL LAB DARAH (OCR NORMALISASI LOINC)
create table if not exists public.lab_records (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  consultation_id uuid references public.consultations(id) on delete set null,
  test_name text not null,               -- misal: "Hemoglobin", "Leukosit", "Trombosit"
  loinc_code varchar(20),                -- misal: "718-7"
  extracted_value numeric not null,      -- misal: 9.2
  unit varchar(30) not null,             -- misal: "g/dL", "/uL"
  ref_min numeric,                       -- nilai rujukan minimal
  ref_max numeric,                       -- nilai rujukan maksimal
  status lab_value_status not null,
  is_user_edited boolean default false,  -- penanda apakah pasien mengoreksi OCR
  created_at timestamptz default now()
);

-- 3.5 RIWAYAT SCAN LESI KULIT (DERMA RECORDS)
create table if not exists public.skin_records (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  consultation_id uuid references public.consultations(id) on delete set null,
  predicted_class text not null,         -- 'Melanoma', 'Melanocytic Nevi', dsb.
  confidence numeric(5, 4) not null,     -- misal: 0.9421
  risk_level lesion_risk_level not null,
  image_path text,                       -- path di Supabase Storage
  gradcam_path text,                     -- path heatmap XAI
  created_at timestamptz default now()
);

-- 3.6 RIWAYAT ANALISIS FOTO LUKA (WOUND RECORDS)
create table if not exists public.wound_records (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  consultation_id uuid references public.consultations(id) on delete set null,
  wound_type text not null,              -- 'Sayat Superficial', 'Luka Bakar Derajat 1', dsb.
  healing_phase wound_healing_phase not null,
  estimated_healing_min_days int not null,
  estimated_healing_max_days int not null,
  infection_signs boolean default false,
  first_aid_steps jsonb default '[]'::jsonb,
  image_path text,
  created_at timestamptz default now()
);

-- ==============================================================================
-- 4. TABEL PENGETAHUAN PUBLIK & RAG MEDIS
-- ==============================================================================

-- 4.1 BANK KORPUS RAG MEDIS (KEMENKES KMK 1186/2022 & MEDLINEPLUS)
create table if not exists public.medical_knowledge (
  id uuid default gen_random_uuid() primary key,
  disease_name text not null,
  icd_10_code varchar(10),
  topic_category varchar(50),            -- 'anamnesis', 'red_flags', 'terapi', 'edukasi'
  content_chunk text not null,
  source_title text not null,            -- 'KMK No. HK.01.07/MENKES/1186/2022'
  source_chapter text,                   -- 'Bab IV: Tatalaksana DBD'
  page_number int not null,              -- Halaman dokumen fisik
  source_url text,
  license text not null default 'Pemerintah RI / Public Domain',
  content_hash varchar(64) unique,       -- SHA-256 hash untuk mencegah chunk duplikat
  embedding vector(768) not null,        -- Output text-embedding-004 Gemini
  created_at timestamptz default now()
);

-- 4.2 KATALOG REFERENSI OBAT RESMI (BPOM & FORNAS KEMENKES)
create table if not exists public.medicines (
  id bigserial primary key,
  generic_name text not null,            -- Contoh: "Parasetamol"
  brand_names text[] default '{}',       -- Contoh: {"Panadol", "Sanmol"}
  drug_class drug_classification not null,
  indication text not null,
  standard_dosage text not null,
  contraindications text,
  warnings text,
  online_search_query text,              -- Link format pencarian apotek online
  is_prescription_required boolean not null,
  embedding vector(768),                 -- Output Gemini text-embedding-004
  fts_doc tsvector,                      -- Dokumen FTS terindeks otomatis via trigger
  created_at timestamptz default now()
);

-- Trigger untuk mengisi fts_doc secara otomatis saat insert/update (100% Bebas Error IMMUTABLE)
create or replace function public.medicines_update_fts()
returns trigger language plpgsql as $$
begin
  new.fts_doc := to_tsvector('simple', 
    coalesce(new.generic_name, '') || ' ' || 
    coalesce(array_to_string(new.brand_names, ' '), '') || ' ' || 
    coalesce(new.indication, '') || ' ' || 
    coalesce(new.warnings, '')
  );
  return new;
end;
$$;

drop trigger if exists trg_medicines_fts on public.medicines;
create trigger trg_medicines_fts
before insert or update on public.medicines
for each row execute function public.medicines_update_fts();

-- ==============================================================================
-- 5. INDEKS KINERJA TINGGI ("SECEPAT KILAT" OPTIMIZATIONS)
-- ==============================================================================

-- 5.1 HNSW Vector Index (Hierarchical Navigable Small World)
-- Jauh lebih cepat dari IVFFlat (<10 ms query time, efisiensi tinggi tanpa rebuild berkala)
create index if not exists idx_medical_knowledge_embedding_hnsw
  on public.medical_knowledge
  using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

create index if not exists idx_medicines_embedding_hnsw
  on public.medicines
  using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

-- 5.2 GIN Full-Text Search (FTS) & Trigram Search untuk Autocomplete Cepat
create index if not exists idx_medicines_fts
  on public.medicines using gin (fts_doc);

create index if not exists idx_medicines_generic_trgm
  on public.medicines
  using gin (generic_name gin_trgm_ops);

create index if not exists idx_medical_knowledge_disease_trgm
  on public.medical_knowledge
  using gin (disease_name gin_trgm_ops);

-- 5.3 Composite B-Tree Indexes untuk Query Cepat Aplikasi
create index if not exists idx_consultations_user_created
  on public.consultations (user_id, created_at desc);

create index if not exists idx_consultation_messages_session
  on public.consultation_messages (consultation_id, created_at asc);

create index if not exists idx_lab_records_user_created
  on public.lab_records (user_id, created_at desc);

create index if not exists idx_skin_records_user_created
  on public.skin_records (user_id, created_at desc);

create index if not exists idx_wound_records_user_created
  on public.wound_records (user_id, created_at desc);

-- ==============================================================================
-- 6. STORED PROCEDURE: SEMANTIC VECTOR SEARCH (RAG RUNNER)
-- ==============================================================================

create or replace function match_medical_guidelines (
  query_embedding vector(768),
  match_threshold float default 0.65,
  match_count int default 5,
  filter_topic text default null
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
  similarity float
)
language sql stable parallel safe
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
    1 - (mk.embedding <=> query_embedding) as similarity
  from public.medical_knowledge mk
  where (filter_topic is null or mk.topic_category = filter_topic)
    and 1 - (mk.embedding <=> query_embedding) >= match_threshold
  order by mk.embedding <=> query_embedding asc
  limit match_count;
$$;

create or replace function hybrid_search_medicines (
  query_text text,
  query_embedding vector(768),
  match_count int default 10,
  fts_weight float default 1.0,
  vector_weight float default 1.0
)
returns table (
  id bigint,
  generic_name text,
  brand_names text[],
  drug_class drug_classification,
  indication text,
  standard_dosage text,
  contraindications text,
  warnings text,
  online_search_query text,
  is_prescription_required boolean,
  combined_score float
)
language sql stable parallel safe
as $$
  with fts_matches as (
    select 
      m.id,
      row_number() over (
        order by ts_rank_cd(m.fts_doc, plainto_tsquery('simple', query_text)) desc
      ) as rank
    from public.medicines m
    where m.fts_doc @@ plainto_tsquery('simple', query_text)
    limit 25
  ),
  vector_matches as (
    select 
      m.id,
      row_number() over (order by m.embedding <=> query_embedding asc) as rank
    from public.medicines m
    where m.embedding is not null
    limit 25
  ),
  combined as (
    select
      coalesce(f.id, v.id) as id,
      (coalesce(1.0 / (60 + f.rank), 0.0) * fts_weight) +
      (coalesce(1.0 / (60 + v.rank), 0.0) * vector_weight) as score
    from fts_matches f
    full outer join vector_matches v on f.id = v.id
  )
  select
    m.id,
    m.generic_name,
    m.brand_names,
    m.drug_class,
    m.indication,
    m.standard_dosage,
    m.contraindications,
    m.warnings,
    m.online_search_query,
    m.is_prescription_required,
    c.score as combined_score
  from combined c
  join public.medicines m on m.id = c.id
  order by c.score desc
  limit match_count;
$$;

-- ==============================================================================
-- 7. KEAMANAN & PRIVASI DATA (ROW LEVEL SECURITY - UU PDP NO. 27/2022)
-- ==============================================================================

alter table public.profiles enable row level security;
alter table public.consultations enable row level security;
alter table public.consultation_messages enable row level security;
alter table public.lab_records enable row level security;
alter table public.skin_records enable row level security;
alter table public.wound_records enable row level security;
alter table public.medical_knowledge enable row level security;
alter table public.medicines enable row level security;

-- 7.1 Kebijakan Data Pasien (Hanya pemilik akun yang dapat membaca & mengedit)
create policy "User owns their profile" on public.profiles
  for all using (auth.uid() = id);

create policy "User owns their consultations" on public.consultations
  for all using (auth.uid() = user_id);

create policy "User owns their messages" on public.consultation_messages
  for all using (
    exists (
      select 1 from public.consultations c
      where c.id = consultation_messages.consultation_id
      and c.user_id = auth.uid()
    )
  );

create policy "User owns their lab records" on public.lab_records
  for all using (auth.uid() = user_id);

create policy "User owns their skin records" on public.skin_records
  for all using (auth.uid() = user_id);

create policy "User owns their wound records" on public.wound_records
  for all using (auth.uid() = user_id);

-- 7.2 Kebijakan Pengetahuan Medis & Obat (Publik Read-Only untuk Semua)
create policy "Public read medical knowledge" on public.medical_knowledge
  for select using (true);

create policy "Public read medicines catalog" on public.medicines
  for select using (true);

-- ==============================================================================
-- 8. SETUP STORAGE BUCKET UNTUK FOTO MEDIS (PRIVAT DENGAN SIGNED URL)
-- ==============================================================================

insert into storage.buckets (id, name, public)
values ('medical-scans', 'medical-scans', false)
on conflict (id) do nothing;

create policy "Authenticated users can upload medical scans"
  on storage.objects for insert
  with check (bucket_id = 'medical-scans' and auth.role() = 'authenticated');

create policy "Users can access their own medical scans"
  on storage.objects for select
  using (
    bucket_id = 'medical-scans' 
    and (storage.foldername(name))[1] = auth.uid()::text
  );
