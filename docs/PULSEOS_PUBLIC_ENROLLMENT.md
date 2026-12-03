# Public PulseOS enrollment intake

The home and Construction Workforce Readiness pages now place **Open enrollment form** beside the first enrollment step. The inline form accepts a full name, required phone, optional email, and the Construction Workforce Readiness pathway. US numbers are normalized to +1; international numbers require + and a country code. No student account, payment, admission, credential, or OJT enrollment is created by submitting a request. An administrator follows up to arrange those steps. No applicant contact details are seeded in source control.

## Database-owner rollout (required before production)

1. Back up the database serving PulseOS using the owner's normal process.
2. Apply `supabase/migrations/20261203213000_pulseos_public_enrollment.sql` using that project's normal Supabase migration process. Then apply `supabase/migrations/20261203214500_pulseos_enrollment_review_access.sql` **before accepting any real contact details**. The existing `pulseos_is_admin()` function is a prerequisite. As database owner, explicitly authorize each trusted, provisioned administrator with `INSERT INTO public.pulseos_enrollment_reviewers(user_id) VALUES ('<trusted Auth user UUID>');`. Do not auto-copy all existing admins: the legacy own-role UPDATE policy permits self-promotion. Intake review now independently requires this owner-managed allowlist; it does not repair access policies on unrelated legacy OJT tables.
3. Verify an anonymous request with synthetic contact details in a nonproduction database, that anonymous/nonadmin readers cannot retrieve requests, and that a provisioned administrator can see and update the request in `/ojt-workspace` under **Public enrollment requests**.
4. Release the isolated PulseOS build to `datapulse-social/pulse-os` only, not the shared repository's other projects. This project is not Git-linked, so merging the PR does not publish PulseOS production.
5. Confirm a controlled end-to-end submission and administrator review against the intended live database before announcing enrollment is open. If the migration or network is unavailable, the form shows an error and never claims the request was saved.

The session building this feature has no Supabase management connector or direct external-database access. The migration and live persistence must be completed/verified by the database owner; a Vercel deployment is not evidence they occurred.

## Privacy and operational limits

- Public callers can execute only a narrowly scoped intake RPC. They cannot read, directly insert, update or delete requests. The RPC supplies server-side status, pathway and timestamp, validates constraints, and returns no applicant data. Reusing the same request UUID makes network retries idempotent.
- Only provisioned PulseOS administrators also explicitly allowlisted by the database owner can read requests and change only the review status (`new`, `contacted`, `closed`). Request status is not course admission or completion.
- The administrator inbox shows the oldest 100 requests in the selected status. Move reviewed requests to another status to progress through the queue. Database-owner tools can retrieve the full queue.
- The form clearly explains private enrollment follow-up. It does not subscribe anyone to marketing, send SMS/email, create passwords, or collect sensitive apprenticeship evidence. Do not add private applicant information to GitHub issues or PRs.
- Public intake is write-only, not spam-proof. Database constraints bound individual fields; there is no CAPTCHA or IP-based rate limiting in this feature. Add server-side abuse controls before a high-volume campaign. Apply the organization's retention and privacy practices to the new contact-data table; deletion is intentionally limited to the database owner, not public/API administrators.

## Checks

`node scripts/check-public-enrollment.mjs` executes the actual form with mocked requests and the migration in PGlite. It covers phone-only requests, invalid input, failed-response retry, in-flight double submission, successful submission UI, anonymous/nonadmin access denial, administrator review privileges, and immutable contact data. Tests also reproduce self-promotion through the actual legacy role policies and prove that this does not grant access to applicants or the reviewer allowlist. Phone extensions are rejected instead of silently incorporated; email addresses are encoded in mailto links. It never contacts a live database or creates a real applicant.

Run focused ESLint, `npm run build:pulseos`, and the repository's checks. The isolated build retains the existing branding/routing guards. Live saving and authenticated inbox acceptance require the migrated Supabase environment and a provisioned application administrator.
