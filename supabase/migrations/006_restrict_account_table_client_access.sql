-- Account lookup identifiers are server-only; clients must use account-auth Edge Functions.
revoke all on public.guest_accounts, public.staff_accounts from anon, authenticated;
