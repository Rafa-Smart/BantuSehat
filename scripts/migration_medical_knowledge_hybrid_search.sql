-- ==============================================================================
-- MIGRATION: HYBRID SEARCH (FTS + VECTOR) PADA TABEL MEDICAL_KNOWLEDGE
-- Disiapkan untuk: MediCore AI — Chatbot Klinis & Triase Red-Flag (KMK 1186/2022)
-- Menghubungkan Full-Text Search (GIN tsvector) + HNSW Dense Vector (Cosine Ops)
-- Menggunakan Reciprocal Rank Fusion (RRF k=60)
-- ==============================================================================

-- 1. Tambahkan kolom fts_doc pada medical_knowledge jika belum ada
alter table public.medical_knowledge 
add column if not exists fts_doc tsvector;

-- 2. Fungsi trigger untuk memperbarui fts_doc secara otomatis saat insert/update (100% IMMUTABLE SAFE)
create or replace function public.medical_knowledge_update_fts()
returns trigger language plpgsql as $$
begin
  new.fts_doc := to_tsvector('simple', 
    coalesce(new.disease_name, '') || ' ' || 
    coalesce(new.icd_10_code, '') || ' ' || 
    coalesce(new.topic_category, '') || ' ' || 
    coalesce(new.source_chapter, '') || ' ' || 
    coalesce(new.content_chunk, '')
  );
  return new;
end;
$$;

-- Pasang trigger pada tabel medical_knowledge
drop trigger if exists trg_medical_knowledge_fts on public.medical_knowledge;
create trigger trg_medical_knowledge_fts
before insert or update on public.medical_knowledge
for each row execute function public.medical_knowledge_update_fts();

-- Update data yang sudah ada (jika ada) agar kolom fts_doc terisi
update public.medical_knowledge set id = id;

-- 3. Buat indeks GIN langsung pada kolom fts_doc untuk pencarian teks kilat
drop index if exists idx_medical_knowledge_fts;
create index if not exists idx_medical_knowledge_fts
  on public.medical_knowledge using gin (fts_doc);

-- 4. Pastikan indeks HNSW pada kolom embedding aktif
drop index if exists idx_medical_knowledge_embedding_hnsw;
create index if not exists idx_medical_knowledge_embedding_hnsw
  on public.medical_knowledge
  using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

-- 5. STORED PROCEDURE: HYBRID SEARCH MEDICAL KNOWLEDGE (RECIPROCAL RANK FUSION - RRF)
create or replace function hybrid_search_medical_knowledge (
  query_text text,
  query_embedding vector(768),
  match_count int default 5,
  fts_weight float default 1.0,
  vector_weight float default 1.0,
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
  source_url text,
  combined_score float
)
language sql stable parallel safe
as $$
  with fts_matches as (
    select 
      mk.id,
      row_number() over (
        order by ts_rank_cd(mk.fts_doc, plainto_tsquery('simple', query_text)) desc
      ) as rank
    from public.medical_knowledge mk
    where mk.clinical_review_status = 'approved'
      and mk.fts_doc @@ plainto_tsquery('simple', query_text)
      and (filter_topic is null or mk.topic_category = filter_topic)
    limit 25
  ),
  vector_matches as (
    select 
      mk.id,
      row_number() over (order by mk.embedding <=> query_embedding asc) as rank
    from public.medical_knowledge mk
    where mk.clinical_review_status = 'approved'
      and mk.embedding is not null
      and (filter_topic is null or mk.topic_category = filter_topic)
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
    mk.id,
    mk.disease_name,
    mk.icd_10_code,
    mk.topic_category,
    mk.content_chunk,
    mk.source_title,
    mk.source_chapter,
    mk.page_number,
    mk.source_url,
    c.score as combined_score
  from combined c
  join public.medical_knowledge mk on mk.id = c.id
  order by c.score desc
  limit match_count;
$$;
