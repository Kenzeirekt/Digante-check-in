-- Digante admin-only guest records and private document access.
-- Authorization uses Supabase Auth app_metadata (server-controlled), never user_metadata.

GRANT SELECT ON TABLE public.guest_checkins TO authenticated;

DROP POLICY IF EXISTS "Admins can read guest check-ins" ON public.guest_checkins;
CREATE POLICY "Admins can read guest check-ins"
  ON public.guest_checkins
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS "Admins can view guest verification documents" ON storage.objects;
CREATE POLICY "Admins can view guest verification documents"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'guest-documents'
    AND (SELECT auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
  );
