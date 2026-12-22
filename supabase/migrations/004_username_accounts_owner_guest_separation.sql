-- Separate guest accounts from privileged resort accounts.
-- Existing authentication cleanup was executed directly after verifying record-retention FKs.
create table if not exists public.guest_accounts (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text not null default '',
  phone_number text,
  created_at timestamptz not null default now()
);
create table if not exists public.staff_accounts (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique,
  full_name text not null default '',
  role text not null check (role in ('owner','admin','staff')),
  created_at timestamptz not null default now(),
  constraint staff_accounts_owner_username check (role <> 'owner' or username = 'OWNER')
);
alter table public.guest_accounts enable row level security;
alter table public.staff_accounts enable row level security;
revoke all on public.guest_accounts, public.staff_accounts from anon, authenticated;
grant select on public.guest_accounts to authenticated;
grant select on public.staff_accounts to authenticated;
drop policy if exists "Guests can read own guest account" on public.guest_accounts;
create policy "Guests can read own guest account" on public.guest_accounts for select to authenticated using (id = (select auth.uid()));
drop policy if exists "Staff can read own staff account" on public.staff_accounts;
create policy "Staff can read own staff account" on public.staff_accounts for select to authenticated using (id = (select auth.uid()));
create unique index if not exists staff_accounts_username_lower_idx on public.staff_accounts (lower(username));
create unique index if not exists guest_accounts_username_lower_idx on public.guest_accounts (lower(username));
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"owner"}'::jsonb
where id = '971d460b-594a-406e-a695-d1b443e3e137';
insert into public.staff_accounts (id, username, full_name, role)
select id, 'OWNER', 'Owner', 'owner' from auth.users where id = '971d460b-594a-406e-a695-d1b443e3e137'
on conflict (id) do update set username='OWNER', role='owner';
