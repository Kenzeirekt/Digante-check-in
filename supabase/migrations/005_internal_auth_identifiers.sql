alter table public.staff_accounts add column if not exists auth_email text;
alter table public.guest_accounts add column if not exists auth_email text;
update public.staff_accounts s set auth_email=u.email from auth.users u where u.id=s.id;
