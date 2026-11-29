-- Preserve instrument provenance for new screening results. Old rows remain unknown.
ALTER TABLE public.patient_screening_records
    ADD COLUMN IF NOT EXISTS module_version TEXT NULL;
ALTER TABLE public.patient_screening_records
    ADD COLUMN IF NOT EXISTS catalog_source TEXT NULL;
