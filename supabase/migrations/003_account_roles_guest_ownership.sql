-- Account-based guest, staff, and administrator access.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone_number text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
grant select on public.profiles to authenticated;
revoke update on public.profiles from authenticated;
grant update (full_name, phone_number) on public.profiles to authenticated;
drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone_number)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), nullif(new.raw_user_meta_data ->> 'phone_number', ''))
  on conflict (id) do update set full_name=excluded.full_name, phone_number=excluded.phone_number;
  if coalesce(new.raw_app_meta_data ->> 'role', '') = '' then
    update auth.users set raw_app_meta_data=coalesce(raw_app_meta_data,'{}'::jsonb)||'{"role":"guest"}'::jsonb where id=new.id;
  end if;
  return new;
end;
$$;
revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_digante on auth.users;
create trigger on_auth_user_created_digante after insert on auth.users for each row execute function public.handle_new_auth_user();
insert into public.profiles (id,full_name,phone_number)
select id,coalesce(raw_user_meta_data ->> 'full_name',''),nullif(raw_user_meta_data ->> 'phone_number','') from auth.users
on conflict (id) do nothing;

alter table public.guest_checkins add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.guest_checkins add column if not exists created_by uuid references auth.users(id) on delete set null;
create index if not exists idx_guest_checkins_user_id on public.guest_checkins(user_id);
create index if not exists idx_guest_checkins_created_by on public.guest_checkins(created_by);

drop policy if exists "Admins can read guest check-ins" on public.guest_checkins;
drop policy if exists "Guests can read own guest check-ins" on public.guest_checkins;
drop policy if exists "Staff and admins can read all guest check-ins" on public.guest_checkins;
create policy "Guests can read own guest check-ins" on public.guest_checkins for select to authenticated using ((select auth.uid())=user_id);
create policy "Staff and admins can read all guest check-ins" on public.guest_checkins for select to authenticated using ((select auth.jwt()->'app_metadata'->>'role') in ('staff','admin'));

drop policy if exists "Admins can view guest verification documents" on storage.objects;
drop policy if exists "Staff and admins can view guest verification documents" on storage.objects;
create policy "Staff and admins can view guest verification documents" on storage.objects for select to authenticated using (bucket_id='guest-documents' and (select auth.jwt()->'app_metadata'->>'role') in ('staff','admin'));
