-- v3: perluas instrumen skrining (penglihatan lanjutan, motorik, kognitif lanjutan, pendengaran lanjutan).
ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_instrument_id_check;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_instrument_id_check CHECK (instrument_id IN (
        'heart_rate_ppg', 'visual_acuity', 'hand_tremor', 'astigmatism',
        'color_vision', 'hearing_screening', 'cognitive_screening',
        'contrast_sensitivity', 'amsler_grid', 'near_vision_jaeger',
        'duochrome_balance', 'visual_field_screening',
        'spiral_drawing', 'finger_tapping', 'balance_romberg',
        'tinnitus_screening'));

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_source_type_check;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_source_type_check CHECK (source_type IN (
        'camera_ppg', 'manual', 'tumbling_e_response', 'accelerometer', 'astigmatic_dial_response',
        'color_plate_response', 'pure_tone_response', 'cognitive_task_response',
        'contrast_plate_response', 'amsler_grid_response', 'jaeger_response',
        'duochrome_response', 'visual_field_response',
        'touch_spiral', 'touch_tapping', 'imu_balance', 'tinnitus_matching'));

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_v3_valid;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_v3_valid CHECK (
        CASE instrument_id
            WHEN 'contrast_sensitivity' THEN
                jsonb_typeof(result->'right_log_cs') = 'number'
                AND jsonb_typeof(result->'left_log_cs') = 'number'
            WHEN 'amsler_grid' THEN
                jsonb_typeof(result->'right_normal') = 'boolean'
                AND jsonb_typeof(result->'left_normal') = 'boolean'
            WHEN 'near_vision_jaeger' THEN
                COALESCE(result->>'right_best_j', '') ~ '^[0-9]+$'
                AND COALESCE(result->>'left_best_j', '') ~ '^[0-9]+$'
            WHEN 'duochrome_balance' THEN
                result->>'right_preference' IN ('red', 'green', 'equal')
                AND result->>'left_preference' IN ('red', 'green', 'equal')
            WHEN 'visual_field_screening' THEN
                COALESCE(result->>'right_missed', '') ~ '^[0-9]+$'
                AND COALESCE(result->>'left_missed', '') ~ '^[0-9]+$'
            WHEN 'spiral_drawing' THEN
                jsonb_typeof(result->'mean_radial_error_px') = 'number'
            WHEN 'finger_tapping' THEN
                COALESCE(result->>'right_taps', '') ~ '^[0-9]+$'
                AND COALESCE(result->>'left_taps', '') ~ '^[0-9]+$'
            WHEN 'balance_romberg' THEN
                jsonb_typeof(result->'eyes_open_rms') = 'number'
                AND jsonb_typeof(result->'eyes_closed_rms') = 'number'
            WHEN 'tinnitus_screening' THEN
                jsonb_typeof(result->'has_tinnitus') = 'boolean'
            ELSE TRUE
        END
    );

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
                result->>'task' IN ('reaction', 'recall', 'trail', 'tmt_b', 'stroop', 'digit_span', 'sdmt', 'clock_drawing')
            ELSE TRUE
        END
    );
