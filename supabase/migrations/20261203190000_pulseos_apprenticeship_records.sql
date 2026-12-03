-- Registered-apprenticeship supplement. Existing OJT records remain unchanged.
ALTER TABLE public.pulseos_ojt_programs ADD COLUMN apprenticeship_approach text
  CHECK (apprenticeship_approach IN ('time_based', 'competency_based', 'hybrid'));

ALTER TABLE public.pulseos_ojt_programs ADD CONSTRAINT apprenticeship_time_based_minimum
  CHECK (apprenticeship_approach IS DISTINCT FROM 'time_based' OR required_hours >= 2000);

CREATE TABLE public.pulseos_apprenticeship_requirements (
  key text PRIMARY KEY,
  definition jsonb NOT NULL
);
ALTER TABLE public.pulseos_apprenticeship_requirements ENABLE ROW LEVEL SECURITY;
CREATE POLICY apprenticeship_catalog_read ON public.pulseos_apprenticeship_requirements
  FOR SELECT TO authenticated USING (public.pulseos_is_admin());

CREATE TABLE public.pulseos_apprenticeship_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_id uuid NOT NULL REFERENCES public.pulseos_ojt_programs(id),
  enrollment_id uuid REFERENCES public.pulseos_ojt_enrollments(id),
  requirement_key text NOT NULL REFERENCES public.pulseos_apprenticeship_requirements(key),
  fields jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(fields) = 'object'),
  status text NOT NULL DEFAULT 'recorded' CHECK (status IN ('recorded', 'verified', 'not_applicable')),
  notes text NOT NULL DEFAULT '',
  document_key text,
  supersedes uuid UNIQUE REFERENCES public.pulseos_apprenticeship_records(id),
  recorded_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  recorded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.pulseos_apprenticeship_records(program_id, enrollment_id, requirement_key);
ALTER TABLE public.pulseos_apprenticeship_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY apprenticeship_records_read ON public.pulseos_apprenticeship_records
  FOR SELECT TO authenticated USING (public.pulseos_is_admin());
CREATE POLICY apprenticeship_records_insert ON public.pulseos_apprenticeship_records
  FOR INSERT TO authenticated WITH CHECK (public.pulseos_is_admin() AND recorded_by = auth.uid());
GRANT SELECT ON public.pulseos_apprenticeship_requirements TO authenticated;
GRANT SELECT, INSERT ON public.pulseos_apprenticeship_records TO authenticated;

-- Preserve source documents referenced by any retained revision, not only current records.
CREATE POLICY apprenticeship_evidence_retained_update ON storage.objects AS RESTRICTIVE
  FOR UPDATE TO authenticated USING (
    bucket_id <> 'pulseos-ojt-evidence' OR NOT EXISTS (
      SELECT 1 FROM public.pulseos_apprenticeship_records WHERE document_key = storage.objects.name
    )
  );
CREATE POLICY apprenticeship_evidence_retained_delete ON storage.objects AS RESTRICTIVE
  FOR DELETE TO authenticated USING (
    bucket_id <> 'pulseos-ojt-evidence' OR NOT EXISTS (
      SELECT 1 FROM public.pulseos_apprenticeship_records WHERE document_key = storage.objects.name
    )
  );

CREATE FUNCTION public.pulseos_validate_apprenticeship_record() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE d jsonb; label text; old_record public.pulseos_apprenticeship_records; approach text;
BEGIN
  IF NOT public.pulseos_is_admin() THEN RAISE EXCEPTION 'Administrator access required.' USING ERRCODE = '42501'; END IF;
  SELECT definition INTO STRICT d FROM public.pulseos_apprenticeship_requirements WHERE key = NEW.requirement_key;
  SELECT apprenticeship_approach INTO approach FROM public.pulseos_ojt_programs WHERE id = NEW.program_id;
  IF approach IS NULL THEN RAISE EXCEPTION 'Enable registered-apprenticeship tracking for this program first.'; END IF;
  IF (d->>'scope' = 'apprentice') <> (NEW.enrollment_id IS NOT NULL) THEN
    RAISE EXCEPTION 'Record must match its program or apprentice scope.';
  END IF;
  IF NEW.enrollment_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.pulseos_ojt_enrollments WHERE id = NEW.enrollment_id AND program_id = NEW.program_id
  ) THEN RAISE EXCEPTION 'Enrollment does not belong to this program.'; END IF;
  IF NEW.supersedes IS NOT NULL THEN
    SELECT * INTO STRICT old_record FROM public.pulseos_apprenticeship_records WHERE id = NEW.supersedes;
    IF old_record.program_id <> NEW.program_id OR old_record.enrollment_id IS DISTINCT FROM NEW.enrollment_id
       OR old_record.requirement_key <> NEW.requirement_key THEN RAISE EXCEPTION 'Revision scope must match the original record.'; END IF;
  END IF;
  IF NEW.document_key IS NOT NULL AND NEW.document_key NOT LIKE NEW.program_id::text || '/apprenticeship/%' THEN
    RAISE EXCEPTION 'Evidence must use this program private storage prefix.';
  END IF;
  IF NEW.status = 'not_applicable' AND (NOT (d->>'optional')::boolean OR length(trim(NEW.notes)) = 0) THEN
    RAISE EXCEPTION 'Only conditional requirements allow not-applicable, with a reason.';
  END IF;
  IF NEW.status = 'verified' THEN
    IF NEW.document_key IS NULL OR NOT EXISTS (
      SELECT 1 FROM storage.objects WHERE bucket_id = 'pulseos-ojt-evidence' AND name = NEW.document_key
    ) THEN RAISE EXCEPTION 'Upload private supporting evidence before verification.'; END IF;
    FOR label IN SELECT jsonb_array_elements_text(d->'fields') LOOP
      IF coalesce(trim(NEW.fields->>label), '') = '' THEN RAISE EXCEPTION 'Missing field: %', label; END IF;
    END LOOP;
  END IF;
  IF (d->>'notice')::boolean THEN
    -- Validate event/sent dates even for an open notice so deadline calculations are reliable.
    IF coalesce(NEW.fields->>'Event date', '') = '' THEN RAISE EXCEPTION 'Notice requires an event date.'; END IF;
    IF (NEW.fields->>'Event date') !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'Event date must use YYYY-MM-DD.'; END IF;
    PERFORM (NEW.fields->>'Event date')::date;
    IF coalesce(NEW.fields->>'Notified on (leave blank until sent)', '') <> '' THEN
      IF (NEW.fields->>'Notified on (leave blank until sent)') !~ '^\d{4}-\d{2}-\d{2}$' THEN RAISE EXCEPTION 'Notification date must use YYYY-MM-DD.'; END IF;
      IF (NEW.fields->>'Notified on (leave blank until sent)')::date < (NEW.fields->>'Event date')::date THEN
        RAISE EXCEPTION 'Notification date cannot precede event date.';
      END IF;
    END IF;
  END IF;
  NEW.recorded_by := auth.uid();
  NEW.recorded_at := clock_timestamp();
  RETURN NEW;
END $$;
CREATE TRIGGER apprenticeship_record_validate BEFORE INSERT ON public.pulseos_apprenticeship_records
FOR EACH ROW EXECUTE FUNCTION public.pulseos_validate_apprenticeship_record();

-- Records are append-only even if a broader grant is accidentally added later.
CREATE FUNCTION public.pulseos_immutable_apprenticeship_record() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Append a revision; apprenticeship history cannot be overwritten or deleted.'; END $$;
CREATE TRIGGER apprenticeship_record_immutable BEFORE UPDATE OR DELETE ON public.pulseos_apprenticeship_records
FOR EACH ROW EXECUTE FUNCTION public.pulseos_immutable_apprenticeship_record();

CREATE FUNCTION public.pulseos_apprenticeship_completion() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE approach text; target numeric; approved numeric;
BEGIN
  IF NEW.status <> 'completed' OR (TG_OP = 'UPDATE' AND OLD.status = 'completed') THEN RETURN NEW; END IF;
  SELECT apprenticeship_approach, required_hours INTO approach, target FROM public.pulseos_ojt_programs WHERE id = NEW.program_id;
  IF approach IS NULL THEN RETURN NEW; END IF;
  IF approach = 'time_based' AND target < 2000 THEN RAISE EXCEPTION 'Time-based apprenticeship requires at least 2000 OJL hours.'; END IF;
  SELECT coalesce(sum(hours), 0) INTO approved FROM public.pulseos_ojt_hour_entries WHERE enrollment_id = NEW.id AND supervisor_approved_at IS NOT NULL;
  IF approved < target THEN RAISE EXCEPTION 'Approved OJL hours do not meet the sponsor-configured minimum.'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.pulseos_apprenticeship_requirements q
    WHERE (q.definition->>'gate')::boolean AND NOT EXISTS (
      SELECT 1 FROM public.pulseos_apprenticeship_records r
      WHERE r.requirement_key = q.key AND r.program_id = NEW.program_id
        AND (CASE WHEN q.definition->>'scope' = 'program' THEN r.enrollment_id IS NULL ELSE r.enrollment_id = NEW.id END)
        AND r.status IN ('verified', 'not_applicable')
        AND NOT EXISTS (SELECT 1 FROM public.pulseos_apprenticeship_records revision WHERE revision.supersedes = r.id)
    )
  ) THEN RAISE EXCEPTION 'Verify registered-apprenticeship standards, agreement and training records before completion.'; END IF;
  IF NEW.end_date IS NULL THEN NEW.end_date := current_date; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER apprenticeship_completion_gate BEFORE INSERT OR UPDATE ON public.pulseos_ojt_enrollments
FOR EACH ROW EXECUTE FUNCTION public.pulseos_apprenticeship_completion();

CREATE FUNCTION public.pulseos_apprenticeship_completion_notice() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status = 'completed' AND (TG_OP = 'INSERT' OR OLD.status <> 'completed') AND EXISTS (
    SELECT 1 FROM public.pulseos_ojt_programs WHERE id = NEW.program_id AND apprenticeship_approach IS NOT NULL
  ) THEN
    INSERT INTO public.pulseos_apprenticeship_records(program_id, enrollment_id, requirement_key, fields)
    VALUES (NEW.program_id, NEW.id, 'completion_notice', jsonb_build_object('Event date', NEW.end_date::text));
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER apprenticeship_completion_notice AFTER INSERT OR UPDATE ON public.pulseos_ojt_enrollments
FOR EACH ROW EXECUTE FUNCTION public.pulseos_apprenticeship_completion_notice();

-- Baseline from supplied Part 29 checklist; sponsor must confirm effective law and agency additions.
INSERT INTO public.pulseos_apprenticeship_requirements (key, definition) VALUES
('standard_01', '{"key": "standard_01", "scope": "program", "title": "Skilled occupation", "citation": "29.5(b)(1)", "details": "Retain the organized written program standards subscribed to by the sponsor, covering employment, training and supervision in a skilled occupation.", "fields": ["Occupation and employment terms", "Sponsor subscription/signature reference", "Standards version and effective date"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_02', '{"key": "standard_02", "scope": "program", "title": "Term and approach", "citation": "29.5(b)(2)", "details": "Sponsor selects time-based (at least 2,000 OJL hours), competency-based (OJL plus sponsor-verified assessment), or hybrid (minimum hours plus competency), subject to agency approval.", "fields": ["Term and approach", "Agency approval reference", "OJL integration and assessment method"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_03', '{"key": "standard_03", "scope": "program", "title": "Work-process schedule", "citation": "29.5(b)(3)", "details": "Supervised work processes with approximate time in each major process.", "fields": ["Processes and approximate hours"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_04', '{"key": "standard_04", "scope": "program", "title": "Related instruction and instructors", "citation": "29.5(b)(4)", "details": "144 hours/year is recommended, not a universal statutory minimum. Instructors need state vocational qualifications OR subject expertise, AND teaching/adult-learning training.", "fields": ["Annual instruction hours and delivery", "Instructor qualifications", "Teaching and adult-learning training"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_05', '{"key": "standard_05", "scope": "program", "title": "Wage progression", "citation": "29.5(b)(5)", "details": "Progressively increasing wages; applicable federal/state/CBA wage floor.", "fields": ["Wage steps and skill triggers", "Applicable wage floor"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_06', '{"key": "standard_06", "scope": "program", "title": "Periodic evaluation", "citation": "29.5(b)(6)", "details": "Review job performance and related instruction; maintain progress records.", "fields": ["Review schedule and evaluation method"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_07', '{"key": "standard_07", "scope": "program", "title": "Supervision ratio", "citation": "29.5(b)(7)", "details": "Numeric apprentice-to-journeyworker ratio and its job-site/workforce/department/plant application.", "fields": ["Numeric ratio and application"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_08', '{"key": "standard_08", "scope": "program", "title": "Probation", "citation": "29.5(b)(8)", "details": "Full completion credit; no longer than 25% of term or one year, whichever is shorter.", "fields": ["Probation duration", "Full term and probation calculation", "Completion credit"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_09', '{"key": "standard_09", "scope": "program", "title": "Safe training", "citation": "29.5(b)(9)", "details": "Adequate safe equipment/facilities, supervision and safety instruction in OJL and related instruction.", "fields": ["Facilities and equipment", "Safety instruction and supervision"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_10', '{"key": "standard_10", "scope": "program", "title": "Entry qualifications", "citation": "29.5(b)(10)", "details": "Minimum eligible starting age is 16.", "fields": ["Entry qualifications and minimum age"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_11', '{"key": "standard_11", "scope": "program", "title": "Written agreements", "citation": "29.5(b)(11)", "details": "Written agreement meeting \u00a729.7 or recognized state law, incorporating standards.", "fields": ["Agreement policy and standards reference"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_12', '{"key": "standard_12", "scope": "program", "title": "Advanced credit", "citation": "29.5(b)(12)", "details": "Equal treatment for prior competency, experience, training and skills; commensurate wages.", "fields": ["Credit policy and wage placement"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_13', '{"key": "standard_13", "scope": "program", "title": "Transfers", "citation": "29.5(b)(13)", "details": "Apprentice and affected sponsors agree; provide OJL/instruction transcript, same occupation, new agreement for a new sponsor.", "fields": ["Transfer policy and transcript process"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_14', '{"key": "standard_14", "scope": "program", "title": "Qualified personnel", "citation": "29.5(b)(14)", "details": "Qualified trainers and adequate on-the-job supervision.", "fields": ["Personnel qualifications and supervision"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_15', '{"key": "standard_15", "scope": "program", "title": "Completion recognition", "citation": "29.5(b)(15)", "details": "Completion certificate is issued by the Registration Agency, not PulseOS.", "fields": ["Agency certificate process"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_16', '{"key": "standard_16", "scope": "program", "title": "Interim credentials", "citation": "29.5(b)(16)", "details": "Optional only for competency/hybrid programs choosing interim credentials; identify components and assessment.", "fields": ["Credential components and assessment, or reason not used"], "gate": true, "optional": true, "notice": false}'::jsonb),
('standard_17', '{"key": "standard_17", "scope": "program", "title": "Registration Agency", "citation": "29.5(b)(17)", "details": "Identify agency and current contact information. Florida sponsors should confirm FLDOE Office of Apprenticeship and the current regional representative; do not assume a contact remains current.", "fields": ["Agency name", "Agency address, phone and email", "Sponsor contact details"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_18', '{"key": "standard_18", "scope": "program", "title": "Program registration and amendments", "citation": "29.5(b)(18)", "details": "Registration/cancellation/deregistration process; promptly submit standards amendments for approval.", "fields": ["Registration and amendment procedures"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_19', '{"key": "standard_19", "scope": "program", "title": "Agreement registration and notices", "citation": "29.5(b)(19)", "details": "Register agreements/amendments; notify completions, transfers, suspensions, cancellations and reasons.", "fields": ["Registration and notice procedures"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_20', '{"key": "standard_20", "scope": "program", "title": "Probationary cancellation", "citation": "29.5(b)(20)", "details": "Either party can cancel during probation without stated cause; no adverse completion-rate impact.", "fields": ["Probationary cancellation policy"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_21', '{"key": "standard_21", "scope": "program", "title": "Equal opportunity / Part 30", "citation": "29.5(b)(21)", "details": "Retain pledge, applicable affirmative-action program and selection method, or approved parallel state-plan requirements. Part 30 has additional obligations; this checklist is not a full Part 30 audit.", "fields": ["EEO pledge", "Affirmative-action applicability and plan", "Selection method", "Part 30 conformity statement"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_22', '{"key": "standard_22", "scope": "program", "title": "Complaint authority", "citation": "29.5(b)(22)", "details": "Individual authorized to receive, process and dispose of complaints.", "fields": ["Name, address, phone and email", "Complaint process"], "gate": true, "optional": false, "notice": false}'::jsonb),
('standard_23', '{"key": "standard_23", "scope": "program", "title": "Record retention", "citation": "29.5(b)(23)", "details": "Maintain all apprenticeship records required by OA/SAA and applicable law. Confirm retention periods, access controls and agency-specific records; Part 29 does not give one universal retention period here.", "fields": ["Retention policy and legal sources", "Access and production process"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_a', '{"key": "agreement_a", "scope": "apprentice", "title": "Signed parties", "citation": "29.7(a)", "details": "Retain executed agreement: apprentice and sponsor/employer; guardian signature if minor. Typed names in this form are not signatures.", "fields": ["Apprentice and sponsor/employer names", "Signature dates and guardian applicability"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_b', '{"key": "agreement_b", "scope": "apprentice", "title": "Birth date / voluntary SSN", "citation": "29.7(b)", "details": "Date of birth is required. SSN is voluntary; do not enter SSNs in these fields. Retain any voluntarily supplied SSN only in an appropriately protected signed agreement.", "fields": ["Date of birth"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_c', '{"key": "agreement_c", "scope": "apprentice", "title": "Sponsor and agency contacts", "citation": "29.7(c)", "details": "Agreement contains sponsor and Registration Agency contacts.", "fields": ["Sponsor contact", "Agency contact"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_d', '{"key": "agreement_d", "scope": "apprentice", "title": "Occupation, start and term", "citation": "29.7(d)", "details": "Agreement states occupation, beginning date and duration.", "fields": ["Occupation", "Beginning date", "Duration"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_e', '{"key": "agreement_e", "scope": "apprentice", "title": "OJL, competencies and instruction", "citation": "29.7(e)", "details": "Time-based OJL hours OR competency skill sets and OJL OR hybrid minimum hours and skills; related instruction hours (144/year recommended).", "fields": ["Approach and OJL hours/component", "Skill sets or time-based reference", "Related instruction hours"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_f', '{"key": "agreement_f", "scope": "apprentice", "title": "Work processes", "citation": "29.7(f)", "details": "Schedule and approximate time in each process.", "fields": ["Work processes and time allocations"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_g', '{"key": "agreement_g", "scope": "apprentice", "title": "Wages and instruction compensation", "citation": "29.7(g)", "details": "Graduated wages; state whether required related instruction is compensated.", "fields": ["Graduated wage schedule", "Instruction compensation terms"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_h', '{"key": "agreement_h", "scope": "apprentice", "title": "Probation and cancellation terms", "citation": "29.7(h)", "details": "Specific probation period; post-probation apprentice-request cancellation or sponsor good cause, notice, corrective opportunity and written final notices.", "fields": ["Probation period", "Post-probation notice and corrective-action terms"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_i', '{"key": "agreement_i", "scope": "apprentice", "title": "Incorporated standards", "citation": "29.7(i)", "details": "Identify standards in force at execution and amendments during agreement.", "fields": ["Standards version and incorporation reference"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_j', '{"key": "agreement_j", "scope": "apprentice", "title": "Equal opportunity statement", "citation": "29.7(j)", "details": "Cover race, color, religion, national origin, sex, sexual orientation, age 40+, genetic information and disability.", "fields": ["Agreement EEO statement/reference"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_k', '{"key": "agreement_k", "scope": "apprentice", "title": "Controversy authority", "citation": "29.7(k)", "details": "Name, address, phone/email of authority for unresolved agreement controversies.", "fields": ["Authority contact and dispute procedure"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agreement_l', '{"key": "agreement_l", "scope": "apprentice", "title": "Demographic request", "citation": "29.7(l)", "details": "Retain evidence that race, sex, ethnicity and disability data were requested. Do not require disclosure or record sensitive responses in general notes.", "fields": ["Request date, method and protected record reference"], "gate": true, "optional": false, "notice": false}'::jsonb),
('registration', '{"key": "registration", "scope": "program", "title": "Sponsor registration", "citation": "29.2; 29.3(a)\u2013(b),(f); 29.13", "details": "Sponsor operates/registers program; a software platform is not itself registered merely by keeping records. Confirm recognized agency and state requirements.", "fields": ["Sponsor registration number", "Agency recognition and state-law source", "Registration date and status"], "gate": true, "optional": false, "notice": false}'::jsonb),
('occupation', '{"key": "occupation", "scope": "program", "title": "Apprenticeable occupation", "citation": "29.4", "details": "Structured supervised OJL, recognized occupation, related instruction, occupation requiring at least 2,000 hours OJL; distinguish occupation eligibility from competency-based individual term.", "fields": ["Industry recognition", "Structured OJL and related instruction", "Occupation duration basis"], "gate": true, "optional": false, "notice": false}'::jsonb),
('agency_review', '{"key": "agency_review", "scope": "program", "title": "Agency review calendar", "citation": "29.3(g)\u2013(h)", "details": "Retain provisional one-year review, first full-cycle review, and subsequent reviews at least every five years. Agency performs reviews; sponsor tracks dates.", "fields": ["Review type", "Registration/cycle date", "Review due date", "Outcome or pending status"], "gate": false, "optional": false, "notice": false}'::jsonb),
('amendment', '{"key": "amendment", "scope": "program", "title": "Standards amendment", "citation": "29.3(i)", "details": "Track submission/receipt, agency decision within 90 days, and acknowledgment within 90 days of approval. These are agency duties, not an automatic approval.", "fields": ["Version and change", "Agency receipt date", "Decision due date", "Decision and date or pending", "Acknowledgment due date and status"], "gate": false, "optional": true, "notice": false}'::jsonb),
('union', '{"key": "union", "scope": "program", "title": "Union consultation", "citation": "29.3(j)\u2013(k)", "details": "Retain written agreement/no objection for participating union; otherwise furnish application/program to existing bargaining union and allow 45 days for comments before final action. Record no-CBA basis if applicable.", "fields": ["Union participation or no-CBA basis", "Agreement or delivery date and reference", "Comment window and final-action date"], "gate": true, "optional": false, "notice": false}'::jsonb),
('performance', '{"key": "performance", "scope": "program", "title": "Program performance and active apprentices", "citation": "29.6", "details": "At least one registered apprentice, with gaps no longer than one year; agency QA, EEO reviews, completion rates versus national average and technical assistance. Exclude probation cancellations from adverse completion-rate treatment.", "fields": ["Active apprentice roster or gap dates", "QA and EEO review", "Completion cohort, rate and national comparator", "Technical assistance or no-action basis"], "gate": false, "optional": false, "notice": false}'::jsonb),
('individual_registration', '{"key": "individual_registration", "scope": "apprentice", "title": "Individual registration", "citation": "29.3(c)\u2013(d)", "details": "Retain filed agreement or agency-approved master agreement and apprentice data listing. If probationary apprentice is not individually registered, record separate probation notice event within 45 days of employment.", "fields": ["Registration method", "Filing date and agency reference"], "gate": true, "optional": false, "notice": false}'::jsonb),
('instruction', '{"key": "instruction", "scope": "apprentice", "title": "Related-instruction session", "citation": "29.5(b)(4),(6)", "details": "Repeat for each session; retain hours, instructor qualifications/training and evaluation. Sponsor confirms annual target against approved standards.", "fields": ["Session date", "Instruction hours", "Subject and delivery method", "Instructor and qualification reference", "Evaluation"], "gate": true, "optional": false, "notice": false}'::jsonb),
('competency', '{"key": "competency", "scope": "apprentice", "title": "Competency assessment / OJL evaluation", "citation": "29.5(b)(2),(6)", "details": "Sponsor-verified skill demonstrations and testing for competency/hybrid; time-based programs retain OJL performance evaluations.", "fields": ["Assessment date", "Work process and competency", "Testing method and result", "Sponsor verifier and verification date"], "gate": true, "optional": false, "notice": false}'::jsonb),
('wages', '{"key": "wages", "scope": "apprentice", "title": "Wage progression record", "citation": "29.5(b)(5),(12)", "details": "Repeat on each wage change; link to skill/progression step, payroll and any advanced credit.", "fields": ["Effective date", "Wage and unit", "Step and skill/credit basis", "Payroll reference"], "gate": true, "optional": false, "notice": false}'::jsonb),
('progress', '{"key": "progress", "scope": "apprentice", "title": "Periodic progress review", "citation": "29.5(b)(6)", "details": "Repeat according to approved program schedule; review both OJL and related instruction.", "fields": ["Review date", "Reviewer", "OJL performance", "Instruction performance", "Corrective actions and next review"], "gate": true, "optional": false, "notice": false}'::jsonb),
('credit', '{"key": "credit", "scope": "apprentice", "title": "Advanced standing / credit", "citation": "29.5(b)(12)", "details": "Document equally applied prior-learning credit and commensurate wage placement when used.", "fields": ["Credit date and basis", "Hours/competencies credited", "Wage placement"], "gate": false, "optional": true, "notice": false}'::jsonb),
('transfer_record', '{"key": "transfer_record", "scope": "apprentice", "title": "Transfer transcript and agreement", "citation": "29.5(b)(13)", "details": "Provide related-instruction/OJL transcript, same occupation, affected parties consent and new agreement between sponsors. Also create transfer notice event.", "fields": ["Transfer date and occupation", "Affected parties and consent", "Transcript delivery", "New sponsor agreement or same-sponsor basis"], "gate": false, "optional": true, "notice": false}'::jsonb),
('certificate', '{"key": "certificate", "scope": "apprentice", "title": "Agency completion certificate", "citation": "29.5(b)(15)", "details": "Retain agency-issued certificate after completion. Completing training in PulseOS does not issue this certificate.", "fields": ["Issuer", "Certificate number and issue date"], "gate": false, "optional": false, "notice": false}'::jsonb),
('interim', '{"key": "interim", "scope": "apprentice", "title": "Interim credential issued", "citation": "29.5(b)(16)", "details": "Only if approved competency/hybrid standards elect interim credentials.", "fields": ["Credential and issue date", "Occupation component", "Assessment and verifier"], "gate": false, "optional": true, "notice": false}'::jsonb),
('probation_notice', '{"key": "probation_notice", "scope": "apprentice", "title": "Probationary employment notice", "citation": "29.3(d)", "details": "For apprentices not individually registered: event date is employment date; submit names within 45 days.", "fields": ["Event date", "Reason or probationary basis", "Agency recipient", "Notified on (leave blank until sent)", "Delivery method and receipt reference"], "gate": false, "optional": false, "notice": true}'::jsonb),
('completion_notice', '{"key": "completion_notice", "scope": "apprentice", "title": "Completion notice", "citation": "29.3(e)", "details": "Notify agency within 45 days of successful completion. Completion in PulseOS creates an open notice automatically.", "fields": ["Event date", "Reason or probationary basis", "Agency recipient", "Notified on (leave blank until sent)", "Delivery method and receipt reference"], "gate": false, "optional": false, "notice": true}'::jsonb),
('transfer_notice', '{"key": "transfer_notice", "scope": "apprentice", "title": "Transfer notice", "citation": "29.3(e)", "details": "Notify agency within 45 days; retain reasons and transfer transcript/consents.", "fields": ["Event date", "Reason or probationary basis", "Agency recipient", "Notified on (leave blank until sent)", "Delivery method and receipt reference"], "gate": false, "optional": false, "notice": true}'::jsonb),
('suspension_notice', '{"key": "suspension_notice", "scope": "apprentice", "title": "Suspension notice", "citation": "29.3(e); 29.7(h)", "details": "Notify agency within 45 days; retain reasons, apprentice notice and corrective opportunity where required.", "fields": ["Event date", "Reason or probationary basis", "Agency recipient", "Notified on (leave blank until sent)", "Delivery method and receipt reference"], "gate": false, "optional": false, "notice": true}'::jsonb),
('cancellation_notice', '{"key": "cancellation_notice", "scope": "apprentice", "title": "Cancellation notice", "citation": "29.3(e); 29.7(h)", "details": "Notify agency within 45 days; retain reasons or probationary cancellation basis and applicable written notices.", "fields": ["Event date", "Reason or probationary basis", "Agency recipient", "Notified on (leave blank until sent)", "Delivery method and receipt reference"], "gate": false, "optional": false, "notice": true}'::jsonb);
