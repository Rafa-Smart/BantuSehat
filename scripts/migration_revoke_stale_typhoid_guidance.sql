-- The Ministry of Health issued a newer adult typhoid PNPK in 2026.
-- Older KMK 1186/2022 typhoid chunks may have been manually approved before
-- that publication, and their audience/scope is not reliably age-bounded.
-- Keep the records for audit, but require a fresh review before retrieval.
update public.medical_knowledge
set clinical_review_status = 'unreviewed',
    clinical_reviewed_at = null,
    clinical_reviewed_by = null,
    clinical_review_notes = null
where icd_10_code = 'A01.0'
  and source_title ilike '%HK.01.07/MENKES/1186/2022%'
  and clinical_review_status = 'approved';
