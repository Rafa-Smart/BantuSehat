# Threat model HEALTY (draft for release review)

Status reviewed 11 November 2026. This document records controls visible in the
repository and risks that still need implementation or live verification. It is
not a security certification or legal opinion.

## Assets and trust boundaries

- Patient identity, complaints, consultation history, lab values, scan findings,
  SOAP records, uploaded scan images, and device location.
- Supabase Auth sessions, publishable/secret API keys, Gemini credentials, and
  Google OAuth credentials.
- Clinical source corpus, approval metadata, medicine provenance, and facility
  verification metadata.
- Trust boundaries: Flutter device → FastAPI; FastAPI → Supabase Auth/PostgREST/
  Storage; FastAPI → Gemini; device → OSM/Nominatim; operator → Supabase and
  hosting dashboards.

## STRIDE register

| Threat | Current controls evidenced in code | Residual risk / release action | Priority |
| --- | --- | --- | --- |
| Spoofed patient identity or stolen session | Private endpoints validate the Bearer token against Supabase Auth `/user`; API derives owner from the verified token; mobile persists sessions in platform secure storage and clears local state on logout. | Test revocation, expiry, device loss, and account switching against staging. Google OAuth is not live until the Web client and native package configuration are completed. | P0 |
| Patient accesses another patient's records | Owner authorization checks in API; patient tables have RLS and restrictive owner guards in setup/migration; child records must reference an owned consultation. | Apply the full migration set to the new Supabase project and run two-user negative tests; SQL in the repository is not proof of deployed policies. | P0 |
| Secret/API key disclosure | Mobile is configured for a publishable key; backend supports the current secret-key format and sends `sb_secret` through `apikey`; secrets are kept out of the repo template. | A secret key was shared during setup and remains unrotated in Supabase. Replace it in every backend/seed environment, then revoke the exposed key. The local `.env` currently leaves privileged-key entries empty. | P0 |
| Unauthorized alteration or deletion | Database writes use the backend service key; client Storage UPDATE/DELETE is denied by restrictive policies; record and consultation ownership are validated. Patient deletion now requires a verified session with recent interactive `amr` and exact typed confirmation; scan files are removed before Auth deletion. | Test deletion, token revocation, and retry behavior against Supabase staging. Service-key paths bypass RLS, so backend authorization and secret handling remain critical. | P0 |
| Medical image disclosure | `medical-scans` bucket is private; objects use owner-prefixed paths; image metadata is sanitized; upload MIME/size and owner namespace are checked. | Apply storage migrations and test real signed/read behavior on Supabase. Review provider retention and operational backups; cleanup of every old/orphaned object is not proven. | P0 |
| Missing audit trail / repudiation | Application logs report selected provider and persistence failures without intentionally logging patient content or tokens. | No durable security audit trail exists for account/session changes or administrative data access. Define minimal event fields, retention, and access controls before production. | P1 |
| DoS, brute force, and cost exhaustion | Request payloads, uploads, response sizes, and outbound calls have bounds/timeouts; authenticated clinical, Radar, and pharmacy search endpoints use atomic per-patient minute/hour quotas in Supabase; Supabase Auth enforces its own rate limits. | Apply `migration_patient_api_rate_limits.sql` and `migration_patient_pharmacy_rate_limit.sql` before backend deployment. Per-IP, login, anonymous, and global cost quotas still need hosting/API gateway controls and staging abuse tests. | P1 |
| Malicious uploads / parser abuse | MIME/container checks, image decoding and pixel limits, subprocess environment isolation, time/output limits, and temp-file cleanup are implemented. | Fuzzing and native-device upload tests remain outstanding; production reverse-proxy body limits must match backend limits. | P1 |
| Prompt injection or unsafe medical answer | Patient text is bounded and encoded as data; emergency rules run before LLM; RAG requires approved chunks; untrusted citations are filtered; provider output is validated. | No full adversarial prompt-injection, OCR, or image test report exists. Clinical review, red-flag recall, citation correctness, and model accuracy are not established by unit tests. | P0 |
| False or stale clinical/facility/medicine data | Knowledge approval gate, medicine BPOM/clinical provenance, facility source/verification dates, and unknown states fail closed. | A fresh database has no usable approved corpus/catalog until reviewed authoritative data is imported. Obtain clinician/data-owner review and run retrieval plus geographic spot checks. | P0 |
| Location privacy or misleading facility status | Radar endpoints require authentication; GPS is used for a request and not persisted; OSM is labeled community data; unknown emergency/opening attributes are not inferred. | Live geocoding/Overpass failure, coverage, and retention behavior need staging/device tests; official facility data and routing remain incomplete. | P1 |
| Repudiation, consent, and data minimization | Versioned privacy/data-processing acknowledgements are recorded by the verified API; the mobile shell and clinical API routes require active consent; withdrawal is recorded and locks features; account deletion remains available from the consent gate. | The current notice is an implementation draft, not a legally reviewed policy; backup retention and operational retention settings are not established. Obtain owner/legal approval, configure retention, and verify grant/withdraw/delete behavior on staging. | P0 |
| Release artifact substitution or key misuse | Debug/release OAuth fingerprints are documented separately; Android release signing now requires a dedicated keystore configuration and ignores local key files. | Gradle could not be run in this sandbox, release signing has no user keystore yet, and Play signing identity/SHA-1 must be verified by the owner. | P1 |

## Required release gates

1. Rotate the exposed Supabase secret; update backend and trusted seed secrets;
   verify the old key is revoked. Never place it in Flutter or source control.
2. Apply baseline plus every listed migration to staging; verify RLS, Storage,
   Auth, and account-isolation behavior with two real test users.
3. Complete Google Web/Android OAuth provider setup and test sign-in, cancel,
   logout, expiry, and account switching on a signed Android build.
4. Configure gateway rate limits for IP/login/global cost, and complete a reviewed privacy/consent policy and retention rules.
   Exercise the new account/data deletion procedure on staging before collecting
   real patient data.
5. Review/import approved clinical, medicine, and facility datasets; record
   retrieval, citation, red-flag, upload, and availability evaluation results.
6. Configure a protected release keystore and run Android release build and
   install/upgrade tests. Verify the release SHA-1 in Google Cloud/Play Console.

## Account-deletion verification gate

Do not delete the Auth user before removing every owned object from the private
`medical-scans` bucket. Supabase Auth refuses to delete a user who still owns
Storage objects, and existing patient rows depend on Auth/profile cascades. A
deletion endpoint stops before deleting Auth if Storage cleanup fails, then
clears the client session after Auth deletion succeeds. Supabase access JWTs can
remain valid until expiry even after the user is deleted, so every backend
request must continue to verify the session with Auth. Require an explicit,
recent reauthentication proof before starting deletion; do not treat a recent
JWT `iat` alone as reauthentication, because token refresh can issue a new JWT
without a new user interaction and `auth_time` is not a guaranteed Supabase
claim. The endpoint checks for a recent interactive method in the verified
token's `amr` claim and fails closed if it is missing; validate that Google and
email sign-in tokens in the actual project provide the expected claim. The mobile
UI asks for the typed confirmation and tells a user with an old session to sign
out and sign back in. Verify successful deletion, Storage cleanup failures,
Auth deletion failures, and retry behavior on Supabase staging.

These requirements follow the [Supabase user deletion guidance](https://supabase.com/docs/guides/auth/managing-user-data),
[Auth JWT claims reference](https://supabase.com/docs/guides/auth/jwt-fields), and
[Storage object ownership rules](https://supabase.com/docs/guides/storage/security/ownership).

## Verification boundary

The latest repository regression suite passed 193/193 offline tests. The Google
token exchange probe passed with a fake identity provider. These checks do not
contact the user's Supabase project or prove clinical accuracy, OAuth setup,
policy deployment, hosting security, or a production release. The new Supabase
project currently has a local URL/publishable-key configuration; privileged
credentials, migrations, Google Web client, and reviewed data remain pending.
