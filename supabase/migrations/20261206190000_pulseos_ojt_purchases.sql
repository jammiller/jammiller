-- Isolated from legacy public curriculum and legacy self-editable roles.
-- Only the database owner/service role provisions catalog, foremen and assignments.
CREATE TABLE public.pulseos_training_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(trim(title)) > 0),
  competency_codes text[] NOT NULL DEFAULT '{}',
  content text NOT NULL CHECK (length(trim(content)) > 0),
  published boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0
);
CREATE TABLE public.pulseos_training_purchases (
  session_id text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  payment_intent text UNIQUE,
  amount integer NOT NULL DEFAULT 39900 CHECK (amount = 39900),
  currency text NOT NULL DEFAULT 'usd' CHECK (currency = 'usd'),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','revoked')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.pulseos_training_purchases(user_id, status);
CREATE TABLE public.pulseos_training_foremen (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id)
);
CREATE TABLE public.pulseos_training_assignments (
  learner_id uuid PRIMARY KEY REFERENCES auth.users(id),
  foreman_id uuid NOT NULL REFERENCES public.pulseos_training_foremen(user_id),
  learner_label text NOT NULL CHECK (length(trim(learner_label)) > 0),
  job_title text,
  competency_codes text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pulseos_training_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulseos_training_purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulseos_training_foremen ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulseos_training_assignments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pulseos_training_catalog, public.pulseos_training_purchases,
  public.pulseos_training_foremen, public.pulseos_training_assignments FROM anon, authenticated;
GRANT ALL ON public.pulseos_training_catalog, public.pulseos_training_purchases,
  public.pulseos_training_foremen, public.pulseos_training_assignments TO service_role;
GRANT SELECT ON public.pulseos_training_catalog, public.pulseos_training_purchases,
  public.pulseos_training_assignments TO authenticated;
CREATE POLICY own_purchase ON public.pulseos_training_purchases FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY own_training_assignment ON public.pulseos_training_assignments FOR SELECT TO authenticated
  USING (learner_id = auth.uid() OR foreman_id = auth.uid());
CREATE POLICY paid_training_catalog ON public.pulseos_training_catalog FOR SELECT TO authenticated
  USING (published AND EXISTS (SELECT 1 FROM public.pulseos_training_purchases WHERE user_id = auth.uid() AND status = 'paid'));

CREATE FUNCTION public.pulseos_training_status() RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'paid', EXISTS (SELECT 1 FROM public.pulseos_training_purchases WHERE user_id = auth.uid() AND status = 'paid'),
    'foreman', EXISTS (SELECT 1 FROM public.pulseos_training_foremen WHERE user_id = auth.uid()),
    'catalog_ready', EXISTS (SELECT 1 FROM public.pulseos_training_catalog WHERE published)
  );
$$;
REVOKE ALL ON FUNCTION public.pulseos_training_status() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.pulseos_training_status() FROM anon;
GRANT EXECUTE ON FUNCTION public.pulseos_training_status() TO authenticated;

-- A foreman chooses only approved static job titles for their owner-assigned learners.
CREATE FUNCTION public.pulseos_assign_training_job(learner uuid, job text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE codes text[];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.pulseos_training_foremen WHERE user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Foreman access required';
  END IF;
  codes := CASE job
    WHEN 'Construction Laborer' THEN ARRAY['COMP-001','COMP-002','COMP-008','COMP-023','COMP-024','COMP-032','COMP-033']
    WHEN 'Carpenter I' THEN ARRAY['COMP-001','COMP-002','COMP-003','COMP-009','COMP-010','COMP-012','COMP-019','COMP-023','COMP-032']
    WHEN 'Carpenter II' THEN ARRAY['COMP-001','COMP-003','COMP-004','COMP-009','COMP-010','COMP-012','COMP-019','COMP-020','COMP-023','COMP-025','COMP-032']
    WHEN 'Electrician' THEN ARRAY['COMP-001','COMP-002','COMP-007','COMP-009','COMP-015','COMP-019','COMP-022','COMP-023','COMP-032']
    WHEN 'Equipment Operator' THEN ARRAY['COMP-001','COMP-002','COMP-005','COMP-018','COMP-023','COMP-024','COMP-026','COMP-032']
    WHEN 'Foreman' THEN ARRAY['COMP-001','COMP-003','COMP-019','COMP-020','COMP-023','COMP-025','COMP-026','COMP-027','COMP-028','COMP-029','COMP-031','COMP-032','COMP-034']
    WHEN 'Superintendent' THEN ARRAY['COMP-001','COMP-019','COMP-020','COMP-022','COMP-025','COMP-026','COMP-027','COMP-028','COMP-029','COMP-030','COMP-031','COMP-032','COMP-034','COMP-035']
    WHEN 'Safety Manager' THEN ARRAY['COMP-001','COMP-002','COMP-003','COMP-004','COMP-005','COMP-006','COMP-007','COMP-008','COMP-020','COMP-029','COMP-030','COMP-031','COMP-032']
    ELSE NULL END;
  IF codes IS NULL THEN RAISE EXCEPTION 'Unknown job title'; END IF;
  UPDATE public.pulseos_training_assignments SET job_title = job, competency_codes = codes, updated_at = now()
    WHERE learner_id = learner AND foreman_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Learner is not assigned to this foreman'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.pulseos_assign_training_job(uuid,text) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.pulseos_assign_training_job(uuid,text) FROM anon;
GRANT EXECUTE ON FUNCTION public.pulseos_assign_training_job(uuid,text) TO authenticated;

-- Refund/dispute tombstones survive delivery before checkout completion.
CREATE TABLE public.pulseos_training_blocked_payments (payment_intent text PRIMARY KEY);
ALTER TABLE public.pulseos_training_blocked_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pulseos_training_blocked_payments FROM anon, authenticated;
GRANT ALL ON public.pulseos_training_blocked_payments TO service_role;
CREATE FUNCTION public.pulseos_settle_training_payment(checkout text, intent text, revoke boolean DEFAULT false) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF intent IS NULL OR length(intent) = 0 THEN RAISE EXCEPTION 'Payment intent required'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(intent, 0));
  IF revoke THEN
    INSERT INTO public.pulseos_training_blocked_payments VALUES (intent) ON CONFLICT DO NOTHING;
    UPDATE public.pulseos_training_purchases SET status = 'revoked' WHERE payment_intent = intent;
  ELSE
    UPDATE public.pulseos_training_purchases SET payment_intent = intent,
      status = CASE WHEN EXISTS (SELECT 1 FROM public.pulseos_training_blocked_payments WHERE payment_intent = intent) THEN 'revoked' ELSE 'paid' END
      WHERE session_id = checkout AND status = 'pending';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.pulseos_settle_training_payment(text,text,boolean) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.pulseos_settle_training_payment(text,text,boolean) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pulseos_settle_training_payment(text,text,boolean) TO service_role;
