-- Allow OWNER accounts to read all guest check-ins in the admin dashboard.
-- Previously this policy covered staff/admin only, so OWNER saw an empty result set.
drop policy if exists "Staff and admins can read all guest check-ins" on public.guest_checkins;

create policy "Staff admins and owner can read all guest check-ins"
on public.guest_checkins
for select
to authenticated
using (
  (auth.jwt() -> 'app_metadata' ->> 'role') in ('staff', 'admin', 'owner')
);
