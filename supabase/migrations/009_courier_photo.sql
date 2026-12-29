-- Kuryerin (ve admin-kuryerin) profil sekli. Fayl yalniz oz qovlugunda: avatars/<user id>/...
begin;
alter table public.profiles add column avatar_path text constraint profiles_avatar_own_folder check (avatar_path like id::text || '/%');
grant update (avatar_path) on public.profiles to authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('avatars', 'avatars', true, 1048576, array['image/jpeg']);
create policy "avatar: oz qovlugu, gor" on storage.objects for select to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatar: oz qovlugu, yukle" on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('courier','admin')));
create policy "avatar: oz qovlugu, sil" on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
notify pgrst, 'reload schema';
commit;
