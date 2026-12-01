-- v5: terima kontrak finger tapping per tangan dari aplikasi mobile dan web.
-- Menjaga format lama right_taps/left_taps tetap valid.

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_instrument_id_check;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_instrument_id_check CHECK (instrument_id IN (
        'heart_rate_ppg', 'visual_acuity', 'hand_tremor', 'astigmatism',
        'color_vision', 'hearing_screening', 'digits_in_noise', 'cognitive_screening',
        'contrast_sensitivity', 'amsler_grid', 'near_vision_jaeger',
        'duochrome_balance', 'visual_field_screening',
        'spiral_drawing', 'finger_tapping', 'balance_romberg',
        'tinnitus_screening'));

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_source_type_check;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_source_type_check CHECK (source_type IN (
        'camera_ppg', 'manual', 'tumbling_e_response', 'accelerometer', 'astigmatic_dial_response',
        'color_plate_response', 'pure_tone_response', 'digits_in_noise_response',
        'cognitive_task_response', 'contrast_plate_response', 'amsler_grid_response',
        'jaeger_response', 'duochrome_response', 'visual_field_response',
        'touch_spiral', 'touch_tapping', 'imu_balance', 'tinnitus_matching'));

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_bpm_valid;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_bpm_valid CHECK (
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
                    AND (result->>'right_trials')::integer BETWEEN 1 AND 60
                    AND (result->>'left_trials')::integer BETWEEN 1 AND 60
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
        ELSE TRUE END
    );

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
                (
                    (COALESCE(result->>'right_taps', '') ~ '^[0-9]+$'
                        AND COALESCE(result->>'left_taps', '') ~ '^[0-9]+$')
                    OR (result->>'hand_side' IN ('right', 'left')
                        AND COALESCE(result->>'total_taps', '') ~ '^[0-9]+$'
                        AND (result->>'total_taps')::integer BETWEEN 0 AND 300)
                )
            WHEN 'balance_romberg' THEN
                jsonb_typeof(result->'eyes_open_rms') = 'number'
                AND jsonb_typeof(result->'eyes_closed_rms') = 'number'
            WHEN 'tinnitus_screening' THEN
                jsonb_typeof(result->'has_tinnitus') = 'boolean'
            WHEN 'digits_in_noise' THEN
                jsonb_typeof(result->'srt_rel_db') = 'number'
                AND result->'calibrated' = 'false'::jsonb
            ELSE TRUE
        END
    );
