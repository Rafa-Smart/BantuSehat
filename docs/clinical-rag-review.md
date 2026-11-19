# Clinical RAG corpus review gate

`medical_knowledge` records are not eligible for chatbot retrieval until a qualified
clinical reviewer has checked the exact text against the cited source. A valid domain,
page number, and embedding prove neither that the passage is present on that page nor
that the passage is clinically current or correctly summarized.

## Review each record

1. Open the primary source and verify the cited document version, section, page, and
   every clinical claim in `content_chunk` (including thresholds, doses, age groups,
   contraindications, and referral instructions).
2. Check whether the recommendation is current and applicable to the intended population.
   Record the reviewer's professional identifier, review time, and concise findings.
3. Approve only the exact content reviewed. Any edit changes the text and requires a new
   review; keep changed records unreviewed until rechecked.

Example administrative update after review (run only with a privileged database role):

```sql
update public.medical_knowledge
set clinical_review_status = 'approved',
    clinical_reviewed_at = now(),
    clinical_reviewed_by = 'reviewer professional ID',
    clinical_review_notes = 'Compared all claims with source document/version and page.'
where content_hash = 'SHA-256 of the exact reviewed content';
```

To reject a record, set `clinical_review_status = 'rejected'` and record the reviewer and
reason in the review metadata. Do not approve a batch only because all rows share a source
URL or title.

## Current corpus status

The seed files contain synthetic summaries with citation metadata. A spot-check of dengue
content found treatment details that did not match the cited page as written (the seed says
adult paracetamol 500–1000 mg every 6–8 hours; the checked KMK passage states 3 × 500–1000 mg).
The Kemenkes JDIH also records KMK 1186/2022 as amended by [KMK 1936/2022](https://jdih.kemkes.go.id/documents/keputusan-menteri-kesehatan-nomor-hk0107menkes19362022), so review must use the currently applicable version. Therefore the corpus must be treated as unreviewed until each chunk is checked. The database
migration sets existing rows to `unreviewed`; both vector and hybrid retrieval and direct
public reads are limited to approved rows. Seed imports inherit the unreviewed database
default. No seed content is auto-approved.

The approval SQL above is an operational instruction, not evidence that any row has been
reviewed. Keep clinical answer evaluation and independent model validation as separate release
gates.

## Skin and wound seed quarantine

The embedded content in `scripts/seed_skin_guidelines.py` and
`scripts/seed_wound_guidelines.py` includes exact page/chapter citations and clinical
instructions that have not been checked against the cited primary documents. Some URLs
could not be verified as exact document links, and the chunks contain high-risk claims
(including melanoma biopsy, burn cooling, tetanus prophylaxis, and wound closure timing).
Do not approve these rows based on plausibility or domain alone. Run
`scripts/migration_revoke_unverified_skin_wound_guidance.sql` against the deployed
database to remove any earlier approvals. Both seed scripts now explicitly write review
status as `unreviewed` on every upsert, so rerunning them cannot preserve a stale approval;
they also require the service-role key and never fall back to an anon key. Successful seed
execution means only that rows were stored, not that the clinical corpus is production
ready. Verify each chunk against current official documents with a qualified reviewer
before approving it.
