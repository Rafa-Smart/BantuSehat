-- Additive upgrade for JSON/SQL/REST screening catalog parity.
-- Run before the regenerated clinical screening seed on existing databases.
BEGIN;
ALTER TABLE public.screening_modules
    ADD COLUMN IF NOT EXISTS scoring JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.screening_rules
    ADD COLUMN IF NOT EXISTS handoff_targets JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.screening_rules ALTER COLUMN risk_level DROP NOT NULL;
UPDATE public.screening_rules
SET handoff_targets = jsonb_build_array(handoff_target)
WHERE handoff_target IS NOT NULL AND handoff_targets = '[]'::jsonb;
COMMIT;
