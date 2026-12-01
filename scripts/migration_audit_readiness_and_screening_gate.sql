BEGIN;

-- Fix the schema readiness failure so chat follow-up actions survive reloads.
ALTER TABLE public.consultation_messages
  ADD COLUMN IF NOT EXISTS interaction_metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.consultation_messages
  DROP CONSTRAINT IF EXISTS consultation_messages_interaction_metadata_object;
ALTER TABLE public.consultation_messages
  ADD CONSTRAINT consultation_messages_interaction_metadata_object
  CHECK (jsonb_typeof(interaction_metadata) = 'object');

-- Keep locally unreviewed screening drafts unavailable in the remote catalog.
UPDATE public.screening_modules
SET review_status = 'draft_unreviewed', is_active = FALSE
WHERE id IN ('diabetes', 'dengue', 'hypertension', 'malaria');

COMMIT;
