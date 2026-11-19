-- Prevent unreviewed synthetic/legacy summaries from being presented as sourced
-- clinical guidance. Apply with the Supabase SQL editor or a privileged role.

alter table public.medical_knowledge
  add column if not exists clinical_review_status text not null default 'unreviewed',
  add column if not exists clinical_reviewed_at timestamptz,
  add column if not exists clinical_reviewed_by text,
  add column if not exists clinical_review_notes text;

alter table public.medical_knowledge
  alter column clinical_review_status set default 'unreviewed',
  alter column clinical_review_status set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.medical_knowledge'::regclass
      and conname = 'medical_knowledge_review_status_check'
  ) then
    alter table public.medical_knowledge
      add constraint medical_knowledge_review_status_check
      check (clinical_review_status in ('unreviewed', 'approved', 'rejected'));
  end if;
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.medical_knowledge'::regclass
      and conname = 'medical_knowledge_approved_review_metadata_check'
  ) then
    alter table public.medical_knowledge
      add constraint medical_knowledge_approved_review_metadata_check
      check (clinical_review_status <> 'approved'
        or (clinical_reviewed_at is not null
          and nullif(btrim(clinical_reviewed_by), '') is not null));
  end if;
end;
$$;

drop policy if exists "Public read medical knowledge" on public.medical_knowledge;
create policy "Public read medical knowledge" on public.medical_knowledge
  for select using (clinical_review_status = 'approved');
drop policy if exists "Restrict medical knowledge to reviewed rows" on public.medical_knowledge;
create policy "Restrict medical knowledge to reviewed rows" on public.medical_knowledge
  as restrictive for select to anon, authenticated
  using (clinical_review_status = 'approved');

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
  from public.medical_knowledge as mk
  where mk.clinical_review_status = 'approved'
    and mk.embedding_model = filter_embedding_model
    and (filter_topic is null or mk.topic_category = filter_topic)
    and 1 - (mk.embedding OPERATOR(public.<=>) query_embedding) >= match_threshold
  order by mk.embedding OPERATOR(public.<=>) query_embedding asc
  limit match_count;
$$;

revoke all on function public.match_medical_guidelines(vector, float, integer, text, text) from public;
grant execute on function public.match_medical_guidelines(vector, float, integer, text, text)
  to anon, authenticated;

-- Optional full-text search must obey the same clinical approval gate.
do $$
begin
  if to_regprocedure(
    'public.hybrid_search_medical_knowledge(text,vector,integer,double precision,double precision,text)'
  ) is not null then
    execute $policy$
      create or replace function public.hybrid_search_medical_knowledge (
        query_text text,
        query_embedding vector(768),
        match_count int default 5,
        fts_weight float default 1.0,
        vector_weight float default 1.0,
        filter_topic text default null
      ) returns table (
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
      ) language sql stable security definer set search_path = '' as $body$
        with text_ranked as (
          select mk.id,
            row_number() over (
              order by ts_rank_cd(mk.fts_doc, plainto_tsquery('simple', query_text)) desc
            ) as rank
          from public.medical_knowledge as mk
          where mk.clinical_review_status = 'approved'
            and mk.fts_doc @@ plainto_tsquery('simple', query_text)
            and (filter_topic is null or mk.topic_category = filter_topic)
          limit 25
        ), vector_ranked as (
          select mk.id,
            row_number() over (order by mk.embedding OPERATOR(public.<=>) query_embedding asc) as rank
          from public.medical_knowledge as mk
          where mk.clinical_review_status = 'approved'
            and mk.embedding is not null
            and mk.embedding_model = 'gemini-embedding-001'
            and (filter_topic is null or mk.topic_category = filter_topic)
          limit 25
        ), combined as (
          select
            coalesce(text_ranked.id, vector_ranked.id) as id,
            (coalesce(1.0 / (60 + text_ranked.rank), 0.0) * fts_weight) +
            (coalesce(1.0 / (60 + vector_ranked.rank), 0.0) * vector_weight) as score
          from text_ranked
          full outer join vector_ranked on text_ranked.id = vector_ranked.id
        )
        select mk.id, mk.disease_name, mk.icd_10_code, mk.topic_category,
          mk.content_chunk, mk.source_title, mk.source_chapter, mk.page_number,
          mk.source_url, combined.score
        from combined
        join public.medical_knowledge as mk on mk.id = combined.id
        order by combined.score desc
        limit match_count;
      $body$
    $policy$;
    execute 'revoke all on function public.hybrid_search_medical_knowledge(text, vector, integer, double precision, double precision, text) from public';
    execute 'grant execute on function public.hybrid_search_medical_knowledge(text, vector, integer, double precision, double precision, text) to anon, authenticated';
  end if;
end;
$$;
