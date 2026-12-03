-- v6: dukung 3 instrumen log metabolik & tubuh (blood_pressure_log, glucose_log, anthropometry).

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_instrument_id_check;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_instrument_id_check CHECK (instrument_id IN (
        'heart_rate_ppg', 'visual_acuity', 'hand_tremor', 'astigmatism',
        'color_vision', 'hearing_screening', 'digits_in_noise', 'cognitive_screening',
        'contrast_sensitivity', 'amsler_grid', 'near_vision_jaeger',
        'duochrome_balance', 'visual_field_screening',
        'spiral_drawing', 'finger_tapping', 'balance_romberg',
        'tinnitus_screening',
        'blood_pressure_log', 'glucose_log', 'anthropometry'));

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_v6_valid;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_v6_valid CHECK (
        CASE instrument_id
            WHEN 'blood_pressure_log' THEN
                COALESCE(result->>'systolic_mmhg', '') ~ '^[0-9]+$'
                AND COALESCE(result->>'diastolic_mmhg', '') ~ '^[0-9]+$'
                AND (result->>'systolic_mmhg')::integer BETWEEN 50 AND 300
                AND (result->>'diastolic_mmhg')::integer BETWEEN 30 AND 200
                AND (result->>'diastolic_mmhg')::integer < (result->>'systolic_mmhg')::integer
                AND source_type = 'manual'
            WHEN 'glucose_log' THEN
                result->>'context' IN ('fasting', 'random', 'post_meal_2h', 'hba1c')
                AND (
                    (result->>'context' = 'hba1c' AND jsonb_typeof(result->'hba1c_pct') = 'number')
                    OR (result->>'context' <> 'hba1c' AND jsonb_typeof(result->'glucose_mg_dl') = 'number')
                )
                AND source_type = 'manual'
            WHEN 'anthropometry' THEN
                jsonb_typeof(result->'weight_kg') = 'number'
                AND jsonb_typeof(result->'height_cm') = 'number'
                AND jsonb_typeof(result->'bmi') = 'number'
                AND source_type = 'manual'
            ELSE TRUE
        END
    );
