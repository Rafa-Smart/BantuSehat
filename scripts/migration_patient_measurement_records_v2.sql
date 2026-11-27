-- v2: tambah instrumen color_vision, hearing_screening, cognitive_screening (aditif, idempoten).
ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_instrument_id_check;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_instrument_id_check CHECK (instrument_id IN (
        'heart_rate_ppg', 'visual_acuity', 'hand_tremor', 'astigmatism',
        'color_vision', 'hearing_screening', 'cognitive_screening'));

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_source_type_check;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_source_type_check CHECK (source_type IN (
        'camera_ppg', 'manual', 'tumbling_e_response', 'accelerometer', 'astigmatic_dial_response',
        'color_plate_response', 'pure_tone_response', 'cognitive_task_response'));

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_v2_valid;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_v2_valid CHECK (
        CASE instrument_id
            WHEN 'color_vision' THEN
                jsonb_typeof(result->'control_passed') = 'boolean'
                AND COALESCE(result->>'plates_total', '') ~ '^[0-9]+$'
                AND COALESCE(result->>'plates_correct', '') ~ '^[0-9]+$'
                AND (result->>'plates_total')::integer BETWEEN 4 AND 24
                AND (result->>'plates_correct')::integer <= (result->>'plates_total')::integer
            WHEN 'hearing_screening' THEN
                jsonb_typeof(result->'right_heard_hz') = 'array'
                AND jsonb_typeof(result->'left_heard_hz') = 'array'
                AND result->'calibrated' = 'false'::jsonb
            WHEN 'cognitive_screening' THEN
                result->>'task' IN ('reaction', 'recall', 'trail')
            ELSE TRUE
        END
    );
