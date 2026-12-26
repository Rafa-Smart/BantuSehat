-- v8: dukung catatan tubuh baru: suhu tubuh, saturasi oksigen (SpO2), dan tidur.
-- BELUM dijalankan di produksi. Jalankan SEBELUM backend versi ini dirilis.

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
        'blood_pressure_log', 'glucose_log', 'anthropometry', 'fetal_movement',
        'body_temperature', 'spo2_log', 'sleep_log'));
