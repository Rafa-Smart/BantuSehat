-- ==============================================================================
-- MIGRATION: HYBRID SEARCH (FTS + VECTOR) PADA TABEL MEDICINES (FIXED IMMUTABLE)
-- Solusi: Menggunakan pre-computed column `fts_doc` dengan Trigger (100% Bebas Error)
-- ==============================================================================

-- 1. Tambahkan kolom embedding 768 dimensi dan kolom fts_doc
alter table public.medicines 
add column if not exists embedding vector(768),
add column if not exists fts_doc tsvector;

-- 2. Buat fungsi trigger untuk memperbarui fts_doc secara otomatis saat insert/update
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

-- Pasang trigger pada tabel medicines
drop trigger if exists trg_medicines_fts on public.medicines;
create trigger trg_medicines_fts
before insert or update on public.medicines
for each row execute function public.medicines_update_fts();

-- Update data yang sudah ada (jika ada) agar kolom fts_doc terisi
update public.medicines set id = id;

-- 3. Buat indeks GIN langsung pada kolom fts_doc (Super Cepat & Standar PostgreSQL)
drop index if exists idx_medicines_fts;
create index if not exists idx_medicines_fts
  on public.medicines using gin (fts_doc);

-- 4. Buat indeks HNSW pada kolom embedding (<10 ms semantic search)
drop index if exists idx_medicines_embedding_hnsw;
create index if not exists idx_medicines_embedding_hnsw
  on public.medicines
  using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

-- 5. STORED PROCEDURE: HYBRID SEARCH MEDICINES (RECIPROCAL RANK FUSION - RRF)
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
