-- Migration: Create Doctor Handshake Sessions Table (Zero-Login Ephemeral Handshake)
-- Standar Keamanan & UU PDP No. 27/2022: Ephemeral 10-Minute TTL, Anti-Bruteforce, Salted Hash

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'handshake_status') THEN
        CREATE TYPE handshake_status AS ENUM ('pending', 'claimed', 'completed', 'expired');
    END IF;
END$$;

CREATE TABLE IF NOT EXISTS patient_doctor_handshakes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    pin_hash VARCHAR(128) NOT NULL,
    pin_salt VARCHAR(32) NOT NULL,
    failed_attempts INT NOT NULL DEFAULT 0,
    encrypted_soap_payload JSONB NOT NULL,
    prescribed_medications JSONB NULL,
    doctor_notes TEXT NULL,
    status handshake_status NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (timezone('utc'::text, now()) + interval '10 minutes')
);

CREATE INDEX IF NOT EXISTS idx_handshakes_expires ON patient_doctor_handshakes(expires_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_handshakes_patient ON patient_doctor_handshakes(patient_id);

ALTER TABLE patient_doctor_handshakes ENABLE ROW LEVEL SECURITY;

-- Pasien hanya bisa mengakses dan membuat sesi miliknya sendiri
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'patient_doctor_handshakes' 
        AND policyname = 'Patients can access own handshakes'
    ) THEN
        CREATE POLICY "Patients can access own handshakes" 
        ON patient_doctor_handshakes 
        FOR ALL TO authenticated 
        USING (auth.uid() = patient_id) 
        WITH CHECK (auth.uid() = patient_id);
    END IF;
END$$;
