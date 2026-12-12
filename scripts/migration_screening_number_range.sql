-- Batas pertanyaan angka wawancara skrining (mis. hari demam DBD: 1-14 hari).
-- Idempoten. Jalankan sebelum scripts/sync_screening_to_supabase.py.
ALTER TABLE public.screening_questions
  ADD COLUMN IF NOT EXISTS number_range jsonb;

COMMENT ON COLUMN public.screening_questions.number_range IS
  'Opsional untuk question_type = number: {"min": int, "max": int, "unit": text}.';
