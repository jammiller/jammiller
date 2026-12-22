# Registered-apprenticeship recordkeeping audit — 2026-12-03

## Scope and failures against the supplied checklist

Audited repository `main` at `24af5a1`, not sponsor records or a production database. PulseOS uses an isolated build from this shared repository. Its project is not Git-linked; repository code is not proof of the exact live production version. No private apprentice records were accessed.

Before this change the checklist was **not met** by the inspected implementation:

- `OJTCompliance.tsx`, `pulseos-ojt-types.ts`, and the September OJT migrations provide programs, trainee/employer/supervisor data, starting wages, daily activity/hours, attestation and supervisor approval.
- `20260920150000_pulseos_ojt_operational_security.sql` provides private uploads and five configurable evidence requirements per state. It does not enumerate the 23 standards or 12 agreement provisions. A generic agreement upload alone does not show that each required provision is present.
- No apprenticeship-specific records existed for program approach/agency approval, work-process time allocations, related instruction/instructor qualifications, sponsor competency assessments, wage progression, advanced credit, transfers/transcripts, agency registration/certificates, notices/deadlines, review calendars or program-performance evidence.
- Existing completion was gated in the UI by configured hours and generic evidence only. It did not check apprenticeship standards or agreements on the database side.

## Changes and coverage

The authenticated OJT workspace now has **Registered-apprenticeship recordkeeping**. Enable an agency-approved approach on the correct sponsor program; ordinary OJT remains separate. Existing records are not automatically certified, rewritten or migrated into verified evidence.

| Supplied checklist | New process |
| --- | --- |
| A: §29.5(a)–(b), all 23 provisions | Program-scoped, individually cited records for every standard, including the sponsor's subscribed written standards as private supporting documents. Conditional interim-credential provision permits explained non-applicability. |
| B: §29.7(a)–(l), all 12 provisions | Apprentice-scoped agreement review records, signed documents including guardian applicability, DOB, contacts, term/processes, instruction, wages, cancellation, incorporated standards, EEO/dispute authority and evidence that demographic data was requested. Typed names are not signatures. |
| C: §29.3 | Sponsor and individual registration evidence; provisional/full-cycle/five-year agency review calendar; amendment receipt/decision/acknowledgment dates; union consultation/comment window; probationary/completion/transfer/suspension/cancellation notices. |
| D: §29.6 | Roster/gap dates, QA/EEO reviews, completion cohort/rate/national comparator and technical-assistance record. Guidance excludes probation cancellations from adverse completion-rate treatment. |
| E: §29.4 | Occupation recognition, structured supervised OJL, duration basis and related instruction evidence. |
| F: §29.13 | Agency recognition/state-law reference in sponsor registration evidence. State recognition is an agency duty, not something software registers. Current agency and regional contacts must be confirmed, not hard-coded as permanently correct. |
| Operational learning/pay records | Repeatable instruction sessions/hours/instructor/evaluation, OJL/competency assessments and sponsor verification, wage steps/payroll links, periodic progress reviews, advanced credit, transfer transcript/consents and interim/agency completion certificates. Existing dated OJL hour ledger remains the daily learning record. |

Program standards and agreement provisions may be supported by the same executed source document. Upload or reuse its private key through revisions; administrators review each applicable provision. Each verified record requires all prompted fields and a retained private evidence object. Conditional items allow not-applicable only with an explanation. Supporting-document content still requires human review.

Corrections append revisions; authenticated reviewer IDs and server timestamps are retained. Superseded evidence no longer counts toward readiness. Sessions, wage changes, reviews and independent notice events are separate records, not revisions of unrelated events. Export the private JSON register plus revision history; **it is not a complete agency submission packet**: the JSON includes OJL ledger rows and existing compliance evidence metadata, but source documents must be retained separately. No SSN field is added. SSN is voluntary in the agreement; do not enter it in general fields. Demographic/disability responses are not required in general fields; the register tracks the request only.

For registered programs, a database trigger requires sponsor-configured supervisor-approved OJL hours and verified program/individual readiness evidence before completion. Time-based programs require at least 2,000 OJL hours. Competency/hybrid programs additionally retain sponsor-verified assessment evidence; the sponsor still evaluates the actual skill sets and instruction against approved standards. Certificates and post-completion notices are deliberately not prerequisites to completing training. Completion creates an open notice in the same transaction; it does not issue a certificate.

Notice dates are calculated as event date plus 45 calendar days in UTC. Pending, overdue, sent and late-sent notices remain visible across all apprentices in the selected program. Revise the original notice to record delivery date, recipient, method and receipt. PulseOS **does not send notices**. Add probationary-employment events when the apprentice is not individually registered, and transfer/suspension/cancellation events when they occur; their legal status is not inferred from the old generic OJT status field. Agency review, amendment and union deadlines are recorded in the prompted fields; they are not automated calendars or notifications.

## Cases the supplied checklist leaves open / external obligations

- The supplied document uses the July 2025 CFR edition. Live eCFR pages retrieved December 3, 2026 flag an amendment published November 6, 2026 (91 FR 70245). Its effective date and applicability were not established here. This change implements the supplied baseline, not a legal opinion on amended law.
- 144 related-instruction hours per year is recommended in the cited text, not an unconditional federal minimum. A competency-based individual term is not automatically 2,000 hours; occupation eligibility and individual progression are different questions.
- §29.5(b)(21) references Part 30, but the attachment is not a complete Part 30/state-law requirements list. Agency-specific forms, retention periods, access segregation, accommodations and further state obligations require confirmation. No universal retention period or automatic purge is invented.
- Registration belongs to an operating sponsor, which need not be a single employer. Software does not itself establish program registration, apprenticeable occupation approval, adequate supervision, wage legality or instruction quality.
- The UI uses existing PulseOS administrator access across the workspace. It does **not** introduce separate tenant/sponsor isolation or a dedicated confidential-demographic role. Do not onboard unrelated sponsors or store sensitive demographic responses without a separate privacy/access review.
- Existing OJL rows describe work activity; the sponsor must align those entries to its approved work-process schedule. This change does not infer mappings, transcript totals, annual instruction sufficiency, review recurrence or cohort statistics from free-text evidence.
- No sponsor's evidence was inspected. A complete schema/checklist does not mean actual sponsor records are complete or legally compliant.

## Release and verification

1. Review/merge the PR into the intended PulseOS source branch. Preserve product isolation and the disconnected shared Git integration.
2. Apply `supabase/migrations/20261203190000_pulseos_apprenticeship_records.sql` through the database owner's normal migration process to the database serving PulseOS. It adds the catalog, append-only register, RLS, approach configuration and completion/notice triggers. It does not change or certify existing records. Back up first; register records intentionally prevent deletion of referenced programs/enrollments.
3. Release the isolated `npm run build:pulseos` artifact to **pulse-os**, not other projects. Database migration must precede enabling apprenticeship tracking.
4. In a nonproduction database with a provisioned PulseOS administrator, exercise program configuration, document upload, partial/verified records, revisions, repeat instruction/wage records, blocked completion, successful completion notice creation, notice delivery revision, export, and nonadmin denial. Then confirm the production version and run a controlled sponsor acceptance review.

Local checks: `node scripts/check-apprenticeship.mjs` executes helper behavior and the actual migration in embedded PostgreSQL (PGlite) with minimal auth/storage/OJT fixtures; tests cover catalog parity, 23+12 coverage, UTC deadlines/leap years, revision supersession/immutability, missing-field/document rejection, approach minimums, completion gates, atomic notice generation/idempotence and nonadmin denial. PGlite is dev-only. This is not a test against the deployed Supabase instance or its complete existing policy set.

The isolated PulseOS build and branding guards pass, as does focused ESLint for changed source/tests. Full-repository lint (50 errors, 2 warnings) and typecheck still fail; both outputs match an untouched `main` checkout exactly after normalizing checkout paths. No new diagnostics were introduced.

The private UI requires an application-authenticated PulseOS administrator. README, docs, CI files and the auth hook did not provide a documented preview test account, preview bypass or seeded browser login. Browser verification of the changed register is therefore blocked; no auth bypass is added and no production account is created. Applying the migration, live release and authenticated UI acceptance remain rollout work, not verified outcomes of this PR.

## Sources

- https://www.ecfr.gov/current/title-29/subtitle-A/part-29/section-29.3
- https://www.ecfr.gov/current/title-29/subtitle-A/part-29/section-29.5
- https://www.ecfr.gov/current/title-29/subtitle-A/part-29/section-29.7
- User-supplied Part 29 checklist (2025 edition); §§29.4, 29.6 and 29.13 coverage follows that baseline.
