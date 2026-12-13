-- v7: dukung instrumen hitung gerakan janin (fetal_movement).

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
        'blood_pressure_log', 'glucose_log', 'anthropometry', 'fetal_movement'));

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_v7_valid;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_v7_valid CHECK (
        instrument_id <> 'fetal_movement' OR (
            COALESCE(result->>'kick_count', '') ~ '^[0-9]+$'
            AND COALESCE(result->>'duration_seconds', '') ~ '^[0-9]+$'
            AND (result->>'kick_count')::integer BETWEEN 0 AND 200
            AND (result->>'duration_seconds')::integer BETWEEN 0 AND 86400
            AND result->>'status' IN ('reached', 'window_elapsed', 'stopped_early')
            AND source_type = 'manual'
        )
    );
