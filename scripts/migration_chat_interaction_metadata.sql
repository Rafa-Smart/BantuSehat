begin;

-- Preserve interactive follow-up questions and actions across chat history reloads.
alter table public.consultation_messages
  add column if not exists interaction_metadata jsonb not null default '{}'::jsonb;

alter table public.consultation_messages
  drop constraint if exists consultation_messages_interaction_metadata_object;
alter table public.consultation_messages
  add constraint consultation_messages_interaction_metadata_object
  check (jsonb_typeof(interaction_metadata) = 'object');

commit;
