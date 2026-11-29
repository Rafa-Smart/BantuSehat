-- Migration: Create patient_screening_records table with RLS
-- Fitur: Riwayat Skrining Mandiri & Pemantauan Risiko Kesehatan

CREATE TABLE IF NOT EXISTS public.patient_screening_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    module_id TEXT NOT NULL,
    module_version TEXT NULL,
    catalog_source TEXT NULL,
    module_title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'mild' CHECK (category IN ('mild', 'chronic')),
    risk_level TEXT NOT NULL CHECK (risk_level IN ('low', 'medium', 'high', 'emergency')),
    score INTEGER NOT NULL DEFAULT 0,
    answers JSONB NOT NULL DEFAULT '{}'::jsonb,
    triggered_rules JSONB NOT NULL DEFAULT '[]'::jsonb,
    red_flags TEXT[] NOT NULL DEFAULT '{}',
    handoff_triggers TEXT[] NOT NULL DEFAULT '{}',
    title TEXT NOT NULL DEFAULT '',
    summary TEXT NOT NULL DEFAULT '',
    next_steps TEXT[] NOT NULL DEFAULT '{}',
    disclaimer TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indices for rapid query by user and module
CREATE INDEX IF NOT EXISTS idx_screening_records_user_created 
    ON public.patient_screening_records (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_screening_records_user_module 
    ON public.patient_screening_records (user_id, module_id, created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.patient_screening_records ENABLE ROW LEVEL SECURITY;

-- Policy: Patients can view only their own records
DROP POLICY IF EXISTS "patient_screening_records_select_policy" ON public.patient_screening_records;
CREATE POLICY "patient_screening_records_select_policy"
    ON public.patient_screening_records
    FOR SELECT
    USING (auth.uid() = user_id);

-- Policy: Patients can insert only their own records
DROP POLICY IF EXISTS "patient_screening_records_insert_policy" ON public.patient_screening_records;
CREATE POLICY "patient_screening_records_insert_policy"
    ON public.patient_screening_records
    FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Policy: Patients can delete their own records (Right to Erasure / UU PDP)
DROP POLICY IF EXISTS "patient_screening_records_delete_policy" ON public.patient_screening_records;
CREATE POLICY "patient_screening_records_delete_policy"
    ON public.patient_screening_records
    FOR DELETE
    USING (auth.uid() = user_id);
