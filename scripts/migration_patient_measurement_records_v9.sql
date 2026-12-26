-- v9: izinkan semua tugas daya ingat yang sudah diterima backend (tmt_b, stroop, digit_span, sdmt, clock_drawing).
-- Sebelumnya constraint v2_valid hanya menerima reaction/recall/trail sehingga menyimpan tes lain gagal (HTTP 503).

ALTER TABLE public.patient_measurement_records
    DROP CONSTRAINT IF EXISTS patient_measurement_records_v2_valid;
ALTER TABLE public.patient_measurement_records
    ADD CONSTRAINT patient_measurement_records_v2_valid CHECK (
        CASE instrument_id
            WHEN 'color_vision' THEN (
                jsonb_typeof(result -> 'control_passed') = 'boolean'
                AND COALESCE(result ->> 'plates_total', '') ~ '^[0-9]+$'
                AND COALESCE(result ->> 'plates_correct', '') ~ '^[0-9]+$'
                AND (result ->> 'plates_total')::integer BETWEEN 4 AND 24
                AND (result ->> 'plates_correct')::integer <= (result ->> 'plates_total')::integer
            )
            WHEN 'hearing_screening' THEN (
                jsonb_typeof(result -> 'right_heard_hz') = 'array'
                AND jsonb_typeof(result -> 'left_heard_hz') = 'array'
                AND (result -> 'calibrated') = 'false'::jsonb
            )
            WHEN 'cognitive_screening' THEN (
                (result ->> 'task') = ANY (ARRAY['reaction', 'recall', 'trail', 'tmt_b', 'stroop', 'digit_span', 'sdmt', 'clock_drawing'])
            )
            ELSE true
        END
    );
