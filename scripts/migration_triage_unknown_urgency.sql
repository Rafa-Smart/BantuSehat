-- Apply before deploying the backend that can persist incomplete assessments.
-- Existing rows keep their original urgency; new unknown assessments use this value.
ALTER TYPE triage_urgency ADD VALUE IF NOT EXISTS 'unknown';
