ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS fixed_cots integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS possible_extra_beds integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rooms_fixed_cots_nonnegative' AND conrelid = 'public.rooms'::regclass) THEN
    ALTER TABLE public.rooms ADD CONSTRAINT rooms_fixed_cots_nonnegative CHECK (fixed_cots >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rooms_possible_extra_beds_nonnegative' AND conrelid = 'public.rooms'::regclass) THEN
    ALTER TABLE public.rooms ADD CONSTRAINT rooms_possible_extra_beds_nonnegative CHECK (possible_extra_beds >= 0);
  END IF;
END $$;

DROP POLICY IF EXISTS "Admins can update rooms" ON public.rooms;
DROP POLICY IF EXISTS "Admins and owners can update rooms" ON public.rooms;
CREATE POLICY "Admins and owners can update rooms"
  ON public.rooms
  FOR UPDATE
  TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'owner'))
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') IN ('admin', 'owner'));

GRANT SELECT ON public.rooms TO anon, authenticated;
GRANT UPDATE ON public.rooms TO authenticated;
