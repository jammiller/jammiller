-- Public intake is separate from administrator-only OJT enrollments.
CREATE TABLE public.pulseos_enrollment_requests (
  id uuid PRIMARY KEY,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  phone text NOT NULL CHECK (phone ~ '^\+[1-9][0-9]{6,14}$'),
  email text CHECK (email IS NULL OR (char_length(email) <= 254 AND email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
  pathway text NOT NULL DEFAULT 'construction-workforce-readiness' CHECK (pathway = 'construction-workforce-readiness'),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pulseos_enrollment_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pulseos_enrollment_requests FROM anon, authenticated;
GRANT SELECT ON public.pulseos_enrollment_requests TO authenticated;
GRANT UPDATE (status) ON public.pulseos_enrollment_requests TO authenticated;
CREATE POLICY "Administrators review enrollment requests" ON public.pulseos_enrollment_requests
  FOR SELECT TO authenticated USING (public.pulseos_is_admin());
CREATE POLICY "Administrators update request status" ON public.pulseos_enrollment_requests
  FOR UPDATE TO authenticated USING (public.pulseos_is_admin()) WITH CHECK (public.pulseos_is_admin());

-- No public SELECT, direct INSERT, status, or timestamp control. Repeated submissions
-- with the same client-generated ID are safe after a lost response.
CREATE FUNCTION public.pulseos_submit_enrollment_request(
  request_id uuid, applicant_name text, applicant_phone text, applicant_email text DEFAULT NULL
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.pulseos_enrollment_requests (id, full_name, phone, email)
  VALUES (request_id, btrim(applicant_name), btrim(applicant_phone), nullif(lower(btrim(applicant_email)), ''))
  ON CONFLICT (id) DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.pulseos_submit_enrollment_request(uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pulseos_submit_enrollment_request(uuid, text, text, text) TO anon, authenticated;
