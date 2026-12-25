-- Profilfotos: aus Connecteam übernommen oder selbst hochgeladen
alter table public.employees add column avatar_path text;
grant update (avatar_path) on public.employees to authenticated;

-- Fotos aller aktiven Kolleginnen und Kollegen (nur Pfade, die Bilder selbst sind geschützt)
create function public.avatar_paths()
returns table (id uuid, avatar_path text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.avatar_path from public.employees e
  where e.is_active and e.avatar_path is not null and public.my_employee_id() is not null
$$;
revoke execute on function public.avatar_paths() from public, anon;
grant execute on function public.avatar_paths() to authenticated, service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Fotos liegen unter <Mitarbeiter-ID>/…; sehen dürfen alle angemeldeten Mitarbeitenden,
-- ändern nur die Person selbst oder Manager
create policy avatar_files_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and public.my_employee_id() is not null);
create policy avatar_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (
    (storage.foldername(name))[1] = public.my_employee_id()::text or public.is_manager()));
create policy avatar_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (
    (storage.foldername(name))[1] = public.my_employee_id()::text or public.is_manager()));
