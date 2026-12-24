-- Phase 7: Storage bucket for user-submitted skill preview images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'skill-previews',
  'skill-previews',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update set
  public = true,
  file_size_limit = 2097152,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp'];

-- Anyone can view uploaded skill previews
drop policy if exists "Public read skill previews" on storage.objects;
create policy "Public read skill previews"
  on storage.objects for select
  using (bucket_id = 'skill-previews');

-- Signed-in users can upload into their own folder (<user_id>/...)
drop policy if exists "Authenticated upload own skill preview" on storage.objects;
create policy "Authenticated upload own skill preview"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'skill-previews'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Users can delete their own uploaded previews
drop policy if exists "Users delete own skill preview" on storage.objects;
create policy "Users delete own skill preview"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'skill-previews'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Ensure authenticated users can submit skills and read their own submissions,
-- while admins can read/update/delete all skills via RLS.
grant select, insert, update, delete on public.skills to authenticated;
grant select, insert, update, delete on public.skills to service_role;
