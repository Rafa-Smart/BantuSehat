-- Persist real sanitized scan objects and prevent client uploads into another
-- patient's storage namespace. Apply before deploying the scan API changes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'medical-scans', 'medical-scans', false, 10485760,
  array['image/jpeg', 'image/png']::text[]
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

alter table public.skin_records
  add column if not exists focus_overlay_path text;

-- Older application versions wrote these paths to Postgres without uploading
-- corresponding objects. Clear only the known synthetic path formats.
update public.skin_records
set image_path = null
where image_path ~ '^(scans|wounds)/[^/]+/original\.jpg$';

update public.skin_records
set gradcam_path = null
where gradcam_path ~ '^scans/[^/]+/gradcam\.png$';

update public.wound_records
set image_path = null
where image_path ~ '^wounds/[^/]+/original\.jpg$';

drop policy if exists "Authenticated users can upload medical scans" on storage.objects;
create policy "Authenticated users can upload medical scans"
  on storage.objects for insert
  with check (
    bucket_id = 'medical-scans'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Restrict medical scan uploads to owner" on storage.objects;
create policy "Restrict medical scan uploads to owner"
  on storage.objects as restrictive for insert to anon, authenticated
  with check (
    bucket_id = 'medical-scans'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can access their own medical scans" on storage.objects;
create policy "Users can access their own medical scans"
  on storage.objects for select
  using (
    bucket_id = 'medical-scans'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Restrict medical scan reads to owner" on storage.objects;
create policy "Restrict medical scan reads to owner"
  on storage.objects as restrictive for select to anon, authenticated
  using (
    bucket_id = 'medical-scans'
    and auth.role() = 'authenticated'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Legacy permissive policies can survive an upgrade. Explicitly deny client
-- mutation of existing scan objects; the trusted backend service role can
-- still perform rollback deletes and authorized retention cleanup.
drop policy if exists "Restrict client updates of medical scans" on storage.objects;
create policy "Restrict client updates of medical scans"
  on storage.objects as restrictive for update to anon, authenticated
  using (bucket_id <> 'medical-scans')
  with check (bucket_id <> 'medical-scans');

drop policy if exists "Restrict client deletes of medical scans" on storage.objects;
create policy "Restrict client deletes of medical scans"
  on storage.objects as restrictive for delete to anon, authenticated
  using (bucket_id <> 'medical-scans');
