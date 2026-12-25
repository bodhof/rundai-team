-- Wissensdatenbank: Ordner mit Dokumenten, die direkt in der App gelesen werden

create table public.kb_folders (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  -- true: alle Mitarbeitenden. false: nur die Abteilungen aus kb_folder_departments.
  -- Bewusst ein eigenes Feld: Wird eine Abteilung gelöscht, darf der Ordner nicht plötzlich für alle offen sein.
  all_staff boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.kb_folder_departments (
  folder_id uuid not null references public.kb_folders (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete cascade,
  primary key (folder_id, department_id)
);
create index kb_folder_departments_department_idx on public.kb_folder_departments (department_id);

create table public.kb_documents (
  id uuid primary key default gen_random_uuid(),
  -- Ordner mit Inhalt lassen sich nicht löschen, damit nichts aus Versehen verschwindet
  folder_id uuid not null references public.kb_folders (id) on delete restrict,
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  lang text not null default 'de',
  kind text not null check (kind in ('pdf', 'word', 'excel', 'powerpoint', 'image', 'video', 'text')),
  file_path text not null,
  file_name text not null,
  file_size bigint not null default 0,
  -- Text aus dem Dokument, nur für die Suche
  search_text text not null default '' check (length(search_text) <= 300000),
  created_by uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index kb_documents_folder_idx on public.kb_documents (folder_id);

-- "Stand" eines Dokuments ändert sich nur mit einer neuen Datei, nicht mit einem neuen Titel
create function public.on_kb_document_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.file_path is distinct from old.file_path then new.updated_at := now(); end if;
  return new;
end $$;
create trigger kb_documents_before_update before update on public.kb_documents
for each row execute function public.on_kb_document_update();

create function public.can_view_kb_folder(p_folder uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_manager() or exists (
    select 1 from public.kb_folders f
    where f.id = p_folder and public.my_employee_id() is not null and (
      f.all_staff
      or exists (
        select 1 from public.kb_folder_departments fd
        join public.employee_departments ed on ed.department_id = fd.department_id
        where fd.folder_id = f.id and ed.employee_id = public.my_employee_id())
    )
  )
$$;

create function public.can_view_kb_document(p_document uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_manager() or exists (
    select 1 from public.kb_documents d where d.id = p_document and public.can_view_kb_folder(d.folder_id)
  )
$$;

-- Ordner anlegen oder ändern, zusammen mit den Abteilungen, die ihn sehen
create function public.save_kb_folder(p_id uuid, p_name text, p_all_staff boolean, p_departments uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  f uuid := p_id;
begin
  if not public.is_manager() then raise exception 'not allowed'; end if;
  if f is null then
    insert into public.kb_folders (name, all_staff, sort_order)
      values (trim(p_name), p_all_staff, (select coalesce(max(sort_order), 0) + 1 from public.kb_folders))
      returning id into f;
  else
    update public.kb_folders set name = trim(p_name), all_staff = p_all_staff where id = f;
    if not found then raise exception 'not found'; end if;
  end if;
  delete from public.kb_folder_departments where folder_id = f;
  if not p_all_staff then
    insert into public.kb_folder_departments (folder_id, department_id)
      select distinct f, d from unnest(p_departments) d;
  end if;
  return f;
end $$;

-- Suche in Titel, Beschreibung, Dateiname und Inhalt. Alle Wörter müssen vorkommen.
-- Läuft mit den Rechten der suchenden Person, findet also nur, was sie auch lesen darf.
create function public.kb_search(p_query text)
returns table (id uuid, snippet text)
language sql stable security invoker set search_path = '' as $$
  with words as (
    select array_agg(w) as list from (
      select w from regexp_split_to_table(lower(trim(p_query)), '\s+') w where w <> '' limit 8) x
  ), docs as (
    select d.id, d.title, d.search_text, words.list,
      lower(d.title) as t,
      lower(d.title || ' ' || d.description || ' ' || d.file_name || ' ' || d.search_text) as everything,
      strpos(lower(d.search_text), words.list[1]) as hit
    from public.kb_documents d, words
    where words.list is not null
  )
  select docs.id,
    case when hit > 0 then
      -- Ausschnitt um die Fundstelle; ein angeschnittenes Wort am Anfang fällt weg
      case when hit > 41 then '… ' || regexp_replace(substr(search_text, hit - 40, 40), '^\S*\s+', '')
        else substr(search_text, 1, hit - 1) end
      || substr(search_text, hit, 120) || ' …'
    end
  from docs
  where (select bool_and(strpos(everything, w) > 0) from unnest(list) w)
  order by (strpos(t, list[1]) > 0) desc, title
  limit 50
$$;

alter table public.kb_folders enable row level security;
alter table public.kb_folder_departments enable row level security;
alter table public.kb_documents enable row level security;

create policy kb_folders_read on public.kb_folders for select to authenticated
  using (public.can_view_kb_folder(id));
create policy kb_folders_delete on public.kb_folders for delete to authenticated
  using (public.is_manager());

create policy kb_folder_departments_read on public.kb_folder_departments for select to authenticated
  using (public.is_manager());

create policy kb_documents_read on public.kb_documents for select to authenticated
  using (public.can_view_kb_folder(folder_id));
create policy kb_documents_insert on public.kb_documents for insert to authenticated
  with check (public.is_manager() and created_by = public.my_employee_id());
create policy kb_documents_update on public.kb_documents for update to authenticated
  using (public.is_manager()) with check (public.is_manager());
create policy kb_documents_delete on public.kb_documents for delete to authenticated
  using (public.is_manager());

revoke all on public.kb_folders, public.kb_folder_departments, public.kb_documents from anon, authenticated;
grant select, insert, update, delete on public.kb_folders, public.kb_folder_departments, public.kb_documents to service_role;
-- Ordner werden nur über save_kb_folder angelegt und geändert
grant select, delete on public.kb_folders to authenticated;
grant select on public.kb_folder_departments to authenticated;
grant select, delete on public.kb_documents to authenticated;
grant insert (id, folder_id, title, description, lang, kind, file_path, file_name, file_size, search_text, created_by)
  on public.kb_documents to authenticated;
grant update (folder_id, title, description, lang, kind, file_path, file_name, file_size, search_text)
  on public.kb_documents to authenticated;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.can_view_kb_folder(uuid)', 'public.can_view_kb_document(uuid)',
    'public.save_kb_folder(uuid, text, boolean, uuid[])', 'public.kb_search(text)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

-- Dateien liegen unter <Dokument-ID>/…
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('knowledge', 'knowledge', false, 52428800, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'video/mp4', 'video/quicktime', 'video/webm',
  'text/plain', 'text/csv'])
on conflict (id) do nothing;

create policy knowledge_files_read on storage.objects for select to authenticated
  using (bucket_id = 'knowledge' and public.can_view_kb_document(((storage.foldername(name))[1])::uuid));
create policy knowledge_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'knowledge' and public.is_manager());
create policy knowledge_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'knowledge' and public.is_manager());
