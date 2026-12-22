-- OWNER must be able to preview and download private guest verification documents.
-- The bucket remains private; access is granted only to authenticated privileged roles.
drop policy if exists "Staff and admins can view guest verification documents" on storage.objects;
drop policy if exists "Staff admins and owner can view guest verification documents" on storage.objects;

create policy "Staff admins and owner can view guest verification documents"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'guest-documents'
  and (auth.jwt() -> 'app_metadata' ->> 'role') in ('staff', 'admin', 'owner')
);
