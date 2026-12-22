-- Do not trust the legacy user-editable administrator role as the sole gate
-- to new applicant data. Only the database owner can provision intake reviewers.
CREATE TABLE public.pulseos_enrollment_reviewers (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
ALTER TABLE public.pulseos_enrollment_reviewers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.pulseos_enrollment_reviewers FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.pulseos_is_enrollment_reviewer() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.pulseos_enrollment_reviewers WHERE user_id = auth.uid());
$$;
REVOKE ALL ON FUNCTION public.pulseos_is_enrollment_reviewer() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pulseos_is_enrollment_reviewer() TO authenticated;

-- Restrictive policies must pass in addition to the existing admin policies.
CREATE POLICY "Owner must authorize applicant readers" ON public.pulseos_enrollment_requests
  AS RESTRICTIVE FOR SELECT TO authenticated USING (public.pulseos_is_enrollment_reviewer());
CREATE POLICY "Owner must authorize applicant reviewers" ON public.pulseos_enrollment_requests
  AS RESTRICTIVE FOR UPDATE TO authenticated
  USING (public.pulseos_is_enrollment_reviewer()) WITH CHECK (public.pulseos_is_enrollment_reviewer());
