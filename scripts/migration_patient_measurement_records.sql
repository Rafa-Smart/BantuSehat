-- Typed device measurements are separate from questionnaire risk records.
CREATE TABLE IF NOT EXISTS public.patient_measurement_records (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    instrument_id TEXT NOT NULL CHECK (instrument_id IN ('heart_rate_ppg', 'visual_acuity', 'hand_tremor', 'astigmatism')),
    source_type TEXT NOT NULL CHECK (source_type IN ('camera_ppg', 'manual', 'tumbling_e_response', 'accelerometer', 'astigmatic_dial_response')),
    measured_at TIMESTAMPTZ NOT NULL,
    protocol_version TEXT NOT NULL,
    algorithm_version TEXT NOT NULL,
    quality_status TEXT NOT NULL CHECK (quality_status IN ('good', 'fair', 'manual', 'indicative')),
    result JSONB NOT NULL CHECK (jsonb_typeof(result) = 'object'),
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT patient_measurement_records_bpm_valid CHECK (
        CASE WHEN instrument_id = 'heart_rate_ppg' THEN
            CASE WHEN COALESCE(result->>'bpm', '') ~ '^[0-9]{2,3}$'
                THEN (result->>'bpm')::integer BETWEEN 30 AND 240
                ELSE FALSE
            END
        WHEN instrument_id = 'visual_acuity' THEN
            CASE
                WHEN COALESCE((result->>'right_correct') ~ '^[0-9]+$', FALSE)
                    AND COALESCE((result->>'left_correct') ~ '^[0-9]+$', FALSE)
                    AND COALESCE((result->>'right_trials') ~ '^[0-9]+$', FALSE)
                    AND COALESCE((result->>'left_trials') ~ '^[0-9]+$', FALSE)
                THEN (result->>'right_correct')::integer <= (result->>'right_trials')::integer
                    AND (result->>'left_correct')::integer <= (result->>'left_trials')::integer
                    AND (result->>'right_trials')::integer BETWEEN 1 AND 30
                    AND (result->>'left_trials')::integer BETWEEN 1 AND 30
                ELSE FALSE
            END
        WHEN instrument_id = 'hand_tremor' THEN
            CASE
                WHEN COALESCE((result->>'rms_acceleration_m_s2') ~ '^[0-9]+(\.[0-9]+)?$', FALSE)
                    AND COALESCE((result->>'dominant_frequency_hz') ~ '^[0-9]+(\.[0-9]+)?$', FALSE)
                    AND COALESCE((result->>'sample_count') ~ '^[0-9]+$', FALSE)
                THEN (result->>'rms_acceleration_m_s2')::numeric BETWEEN 0 AND 50
                    AND (result->>'dominant_frequency_hz')::numeric BETWEEN 0 AND 25
                    AND (result->>'sample_count')::integer BETWEEN 300 AND 5000
                ELSE FALSE
            END
        WHEN instrument_id = 'astigmatism' THEN
            jsonb_typeof(result->'right_uniform') = 'boolean'
            AND jsonb_typeof(result->'left_uniform') = 'boolean'
            AND jsonb_typeof(result->'uses_corrective_lens') = 'boolean'
        ELSE FALSE END
    )
);

CREATE INDEX IF NOT EXISTS idx_patient_measurement_user_time
    ON public.patient_measurement_records (user_id, measured_at DESC);
CREATE INDEX IF NOT EXISTS idx_patient_measurement_user_instrument_time
    ON public.patient_measurement_records (user_id, instrument_id, measured_at DESC);

ALTER TABLE public.patient_measurement_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS patient_measurement_records_select ON public.patient_measurement_records;
CREATE POLICY patient_measurement_records_select ON public.patient_measurement_records
    FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS patient_measurement_records_insert ON public.patient_measurement_records;
CREATE POLICY patient_measurement_records_insert ON public.patient_measurement_records
    FOR INSERT WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS patient_measurement_records_update ON public.patient_measurement_records;
CREATE POLICY patient_measurement_records_update ON public.patient_measurement_records
    FOR UPDATE USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS patient_measurement_records_delete ON public.patient_measurement_records;
CREATE POLICY patient_measurement_records_delete ON public.patient_measurement_records
    FOR DELETE USING (auth.uid() = user_id);
