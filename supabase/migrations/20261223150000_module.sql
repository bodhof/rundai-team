-- Rundai.Team · Module: Chat, Aufgaben, Schulungen, Dateien, Übersetzungen

-- ============================================================================
-- Allgemein
-- ============================================================================

-- Sprache, in der jemand gerade schreibt (für die automatische Übersetzung)
create function public.my_language() returns text
language sql stable security definer set search_path = '' as $$
  select language from public.employees where user_id = auth.uid() and is_active
$$;

-- Übersetzungen werden zwischengespeichert, damit jeder Text nur einmal pro Sprache Kosten verursacht
create table public.translation_cache (
  hash text not null,
  target text not null,
  text text not null,
  created_at timestamptz not null default now(),
  primary key (hash, target)
);
alter table public.translation_cache enable row level security;
-- nur die Server-Funktion "translate" liest und schreibt hier
grant select, insert, update, delete on public.translation_cache to service_role;

-- ============================================================================
-- Chat
-- ============================================================================

create type public.channel_kind as enum ('department', 'group', 'direct', 'announcement');

create table public.channels (
  id uuid primary key default gen_random_uuid(),
  kind public.channel_kind not null,
  name text,
  department_id uuid unique references public.departments (id) on delete cascade,
  created_by uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz,
  is_all_staff boolean not null default false
);

create table public.channel_members (
  channel_id uuid not null references public.channels (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  muted boolean not null default false,
  primary key (channel_id, employee_id)
);
create index channel_members_employee_idx on public.channel_members (employee_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels (id) on delete cascade,
  sender_id uuid references public.employees (id) on delete set null,
  body text not null default '',
  lang text not null default 'de',
  attachment_path text,
  attachment_type text check (attachment_type in ('image', 'audio', 'file')),
  attachment_name text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  check (length(body) > 0 or attachment_path is not null)
);
create index messages_channel_idx on public.messages (channel_id, created_at desc);

create function public.is_channel_member(p_channel uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.channel_members
    where channel_id = p_channel and employee_id = public.my_employee_id()
  )
$$;

create function public.channel_kind_of(p_channel uuid) returns public.channel_kind
language sql stable security definer set search_path = '' as $$
  select kind from public.channels where id = p_channel
$$;

-- Neue Nachricht: Zeitpunkt am Kanal merken, Absender hat sie gelesen
create function public.on_message_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.channels set last_message_at = new.created_at where id = new.channel_id;
  update public.channel_members set last_read_at = new.created_at
    where channel_id = new.channel_id and employee_id = new.sender_id;
  return new;
end $$;
create trigger messages_after_insert after insert on public.messages
for each row execute function public.on_message_insert();

-- Abteilungs-Chats entstehen automatisch mit jeder Abteilung
create function public.on_department_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.channels (kind, name, department_id) values ('department', new.name, new.id);
  return new;
end $$;
create trigger departments_after_insert after insert on public.departments
for each row execute function public.on_department_insert();

create function public.on_department_rename() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.channels set name = new.name where department_id = new.id;
  return new;
end $$;
create trigger departments_after_update after update of name on public.departments
for each row execute function public.on_department_rename();

-- Wer einer Abteilung angehört, ist automatisch im Abteilungs-Chat
create function public.on_employee_department_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.channel_members (channel_id, employee_id)
      select c.id, new.employee_id from public.channels c where c.department_id = new.department_id
      on conflict do nothing;
    return new;
  else
    delete from public.channel_members m using public.channels c
      where c.department_id = old.department_id and m.channel_id = c.id and m.employee_id = old.employee_id;
    return old;
  end if;
end $$;
create trigger employee_departments_sync after insert or delete on public.employee_departments
for each row execute function public.on_employee_department_change();

-- Ankündigungen an alle: jede aktive Person ist Mitglied
create function public.on_employee_all_staff() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.is_active then
    insert into public.channel_members (channel_id, employee_id)
      select c.id, new.id from public.channels c where c.is_all_staff
      on conflict do nothing;
  end if;
  return new;
end $$;
create trigger employees_all_staff after insert or update of is_active on public.employees
for each row execute function public.on_employee_all_staff();

-- Bestehende Abteilungen und Personen übernehmen
insert into public.channels (kind, name, department_id)
  select 'department', d.name, d.id from public.departments d;
insert into public.channel_members (channel_id, employee_id)
  select c.id, ed.employee_id from public.employee_departments ed
  join public.channels c on c.department_id = ed.department_id
  on conflict do nothing;
insert into public.channels (kind, name, is_all_staff) values ('announcement', 'Ankündigungen', true);
insert into public.channel_members (channel_id, employee_id)
  select c.id, e.id from public.channels c, public.employees e where c.is_all_staff and e.is_active
  on conflict do nothing;

-- Übersicht der eigenen Chats mit ungelesenen Nachrichten
create function public.my_channels()
returns table (
  id uuid, kind public.channel_kind, name text, department_id uuid, is_all_staff boolean,
  last_message_at timestamptz, unread bigint, muted boolean,
  last_body text, last_sender text, last_attachment_type text, other_employee_id uuid
)
language sql stable security definer set search_path = '' as $$
  with me as (select public.my_employee_id() as id)
  select c.id, c.kind,
    case when c.kind = 'direct' then (
      select trim(e.first_name || ' ' || e.last_name) from public.channel_members om
      join public.employees e on e.id = om.employee_id
      where om.channel_id = c.id and om.employee_id <> me.id limit 1)
    else c.name end,
    c.department_id, c.is_all_staff, c.last_message_at,
    (select count(*) from public.messages m
      where m.channel_id = c.id and m.created_at > cm.last_read_at and m.sender_id is distinct from me.id and m.deleted_at is null),
    cm.muted,
    lm.body, lm.sender, lm.attachment_type,
    case when c.kind = 'direct' then (
      select om.employee_id from public.channel_members om
      where om.channel_id = c.id and om.employee_id <> me.id limit 1) end
  from me
  join public.channel_members cm on cm.employee_id = me.id
  join public.channels c on c.id = cm.channel_id
  left join lateral (
    select m.body, m.attachment_type, e.first_name as sender
    from public.messages m left join public.employees e on e.id = m.sender_id
    where m.channel_id = c.id and m.deleted_at is null
    order by m.created_at desc limit 1
  ) lm on true
  where me.id is not null
  order by c.is_all_staff desc, coalesce(c.last_message_at, c.created_at) desc
$$;

-- Einzelchat öffnen (wird beim ersten Mal angelegt)
create function public.open_direct_chat(p_other uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.my_employee_id();
  ch uuid;
begin
  if me is null or p_other is null or p_other = me then raise exception 'not allowed'; end if;
  if not exists (select 1 from public.employees where id = p_other and is_active) then raise exception 'not found'; end if;
  select c.id into ch from public.channels c
    where c.kind = 'direct'
      and exists (select 1 from public.channel_members where channel_id = c.id and employee_id = me)
      and exists (select 1 from public.channel_members where channel_id = c.id and employee_id = p_other)
    limit 1;
  if ch is null then
    insert into public.channels (kind, created_by) values ('direct', me) returning id into ch;
    insert into public.channel_members (channel_id, employee_id) values (ch, me), (ch, p_other);
  end if;
  return ch;
end $$;

-- Gelesen markieren
create function public.mark_channel_read(p_channel uuid) returns void
language sql security definer set search_path = '' as $$
  update public.channel_members set last_read_at = now()
  where channel_id = p_channel and employee_id = public.my_employee_id()
$$;

-- Wer hat eine Nachricht gelesen? (für Manager und Absender)
create function public.message_readers(p_message uuid)
returns table (employee_id uuid, name text, read boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, trim(e.first_name || ' ' || e.last_name), cm.last_read_at >= m.created_at
  from public.messages m
  join public.channel_members cm on cm.channel_id = m.channel_id
  join public.employees e on e.id = cm.employee_id
  where m.id = p_message and cm.employee_id is distinct from m.sender_id
    and (public.is_manager() or m.sender_id = public.my_employee_id())
    and public.is_channel_member(m.channel_id)
  order by 3, 2
$$;

-- Mitglieder eines Kanals (Namen) für alle Mitglieder sichtbar
create function public.channel_member_list(p_channel uuid)
returns table (employee_id uuid, name text, role public.app_role)
language sql stable security definer set search_path = '' as $$
  select e.id, trim(e.first_name || ' ' || e.last_name), e.role
  from public.channel_members cm join public.employees e on e.id = cm.employee_id
  where cm.channel_id = p_channel and e.is_active and (public.is_channel_member(p_channel) or public.is_manager())
  order by 2
$$;

alter table public.channels enable row level security;
alter table public.channel_members enable row level security;
alter table public.messages enable row level security;

create policy channels_read on public.channels for select to authenticated
  using (public.is_channel_member(id) or public.is_manager());
create policy channels_manage_insert on public.channels for insert to authenticated
  with check (public.is_manager() and kind in ('group', 'announcement'));
create policy channels_manage_update on public.channels for update to authenticated
  using (public.is_manager() and kind in ('group', 'announcement')) with check (public.is_manager());
create policy channels_manage_delete on public.channels for delete to authenticated
  using (public.is_manager() and kind in ('group', 'announcement') and not is_all_staff);

create policy members_read on public.channel_members for select to authenticated
  using (employee_id = public.my_employee_id() or public.is_manager());
create policy members_manage_insert on public.channel_members for insert to authenticated
  with check (public.is_manager() and public.channel_kind_of(channel_id) in ('group', 'announcement'));
create policy members_manage_delete on public.channel_members for delete to authenticated
  using (public.is_manager() and public.channel_kind_of(channel_id) in ('group', 'announcement'));
create policy members_update_self on public.channel_members for update to authenticated
  using (employee_id = public.my_employee_id()) with check (employee_id = public.my_employee_id());

create policy messages_read on public.messages for select to authenticated
  using (public.is_channel_member(channel_id));
create policy messages_insert on public.messages for insert to authenticated
  with check (
    sender_id = public.my_employee_id()
    and public.is_channel_member(channel_id)
    and (public.channel_kind_of(channel_id) <> 'announcement' or public.is_manager())
  );
-- Eigene Nachrichten zurückziehen (oder als Manager löschen)
create policy messages_update on public.messages for update to authenticated
  using (sender_id = public.my_employee_id() or public.is_manager())
  with check (sender_id = public.my_employee_id() or public.is_manager());

grant select, insert, update, delete on public.channels, public.channel_members, public.messages to service_role;
grant select on public.channels, public.channel_members, public.messages to authenticated;
grant insert (kind, name, created_by) on public.channels to authenticated;
grant update (name) on public.channels to authenticated;
grant delete on public.channels to authenticated;
grant insert (channel_id, employee_id) on public.channel_members to authenticated;
grant update (muted) on public.channel_members to authenticated;
grant delete on public.channel_members to authenticated;
grant insert (channel_id, sender_id, body, lang, attachment_path, attachment_type, attachment_name) on public.messages to authenticated;
grant update (deleted_at) on public.messages to authenticated;

-- ============================================================================
-- Aufgaben (wie Microsoft To Do)
-- ============================================================================

create table public.task_lists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  owner_id uuid references public.employees (id) on delete cascade,   -- persönliche Liste
  department_id uuid references public.departments (id) on delete cascade, -- geteilte Abteilungsliste
  color text not null default 'terracotta',
  created_by uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now()
);

-- Zusätzlich frei gewählte Mitglieder einer geteilten Liste
create table public.task_list_members (
  list_id uuid not null references public.task_lists (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  primary key (list_id, employee_id)
);

create type public.recurrence as enum ('daily', 'weekdays', 'weekly', 'monthly');

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.task_lists (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  notes text not null default '',
  lang text not null default 'de',
  due_date date,
  important boolean not null default false,
  assigned_to uuid references public.employees (id) on delete set null,
  recurrence public.recurrence,
  requires_photo boolean not null default false,
  proof_path text,
  created_by uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  completed_by uuid references public.employees (id) on delete set null
);
create index tasks_list_idx on public.tasks (list_id);
create index tasks_assigned_idx on public.tasks (assigned_to) where completed_at is null;

create table public.task_steps (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  title text not null,
  done boolean not null default false,
  position int not null default 0
);
create index task_steps_task_idx on public.task_steps (task_id);

-- "Mein Tag" ist persönlich: jede Person stellt sich ihre Aufgaben für heute zusammen
create table public.task_my_day (
  task_id uuid not null references public.tasks (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  day date not null default (now() at time zone 'Europe/Berlin')::date,
  primary key (task_id, employee_id, day)
);

create function public.can_access_list(p_list uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.task_lists l
    where l.id = p_list and public.my_employee_id() is not null and (
      l.owner_id = public.my_employee_id()
      or exists (select 1 from public.employee_departments ed where ed.department_id = l.department_id and ed.employee_id = public.my_employee_id())
      or exists (select 1 from public.task_list_members m where m.list_id = l.id and m.employee_id = public.my_employee_id())
      or (l.owner_id is null and public.is_manager())
    )
  )
$$;

create function public.can_access_task(p_task uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tasks t where t.id = p_task
      and (public.can_access_list(t.list_id) or t.assigned_to = public.my_employee_id())
  )
$$;

-- Aufgabe erledigen. Bei Wiederholung entsteht die nächste Aufgabe automatisch.
create function public.complete_task(p_task uuid, p_done boolean default true) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  t public.tasks;
  me uuid := public.my_employee_id();
  next_id uuid;
  next_due date;
  base date;
begin
  if not public.can_access_task(p_task) then raise exception 'not allowed'; end if;
  select * into t from public.tasks where id = p_task for update;
  if not p_done then
    update public.tasks set completed_at = null, completed_by = null where id = p_task;
    return null;
  end if;
  if t.completed_at is not null then return null; end if;
  if t.requires_photo and t.proof_path is null then raise exception 'photo_required'; end if;
  update public.tasks set completed_at = now(), completed_by = me where id = p_task;

  if t.recurrence is not null then
    base := (now() at time zone 'Europe/Berlin')::date;
    next_due := coalesce(t.due_date, base);
    loop
      next_due := case t.recurrence
        when 'daily' then next_due + 1
        when 'weekly' then next_due + 7
        when 'monthly' then (next_due + interval '1 month')::date
        when 'weekdays' then next_due + case extract(isodow from next_due) when 5 then 3 when 6 then 2 else 1 end
      end;
      exit when next_due > base;
    end loop;
    insert into public.tasks (list_id, title, notes, lang, due_date, important, assigned_to, recurrence, requires_photo, created_by)
      values (t.list_id, t.title, t.notes, t.lang, next_due, t.important, t.assigned_to, t.recurrence, t.requires_photo, t.created_by)
      returning id into next_id;
    insert into public.task_steps (task_id, title, position)
      select next_id, s.title, s.position from public.task_steps s where s.task_id = p_task;
    update public.tasks set recurrence = null where id = p_task;
  end if;
  return next_id;
end $$;

-- Persönliche Standardliste "Aufgaben" für jede Person
create function public.ensure_default_list() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.my_employee_id();
  l uuid;
begin
  if me is null then raise exception 'not allowed'; end if;
  select id into l from public.task_lists where owner_id = me order by created_at limit 1;
  if l is null then
    insert into public.task_lists (name, owner_id, created_by) values ('Aufgaben', me, me) returning id into l;
  end if;
  return l;
end $$;

alter table public.task_lists enable row level security;
alter table public.task_list_members enable row level security;
alter table public.tasks enable row level security;
alter table public.task_steps enable row level security;
alter table public.task_my_day enable row level security;

-- Bedingung direkt auf der Zeile (nicht über can_access_list), damit sie auch beim Anlegen greift
create policy lists_read on public.task_lists for select to authenticated
  using (
    public.my_employee_id() is not null and (
      owner_id = public.my_employee_id()
      or (owner_id is null and public.is_manager())
      or exists (select 1 from public.employee_departments ed where ed.department_id = task_lists.department_id and ed.employee_id = public.my_employee_id())
      or exists (select 1 from public.task_list_members m where m.list_id = task_lists.id and m.employee_id = public.my_employee_id())
    )
  );
create policy lists_insert on public.task_lists for insert to authenticated
  with check (
    created_by = public.my_employee_id() and (
      (owner_id = public.my_employee_id() and department_id is null)
      or (owner_id is null and public.is_manager())
    )
  );
create policy lists_update on public.task_lists for update to authenticated
  using (owner_id = public.my_employee_id() or (owner_id is null and public.is_manager()))
  with check (owner_id = public.my_employee_id() or (owner_id is null and public.is_manager()));
create policy lists_delete on public.task_lists for delete to authenticated
  using (owner_id = public.my_employee_id() or (owner_id is null and public.is_manager()));

create policy list_members_read on public.task_list_members for select to authenticated
  using (public.can_access_list(list_id));
create policy list_members_insert on public.task_list_members for insert to authenticated
  with check (public.is_manager());
create policy list_members_delete on public.task_list_members for delete to authenticated
  using (public.is_manager());

create policy tasks_read on public.tasks for select to authenticated
  using (public.can_access_list(list_id) or assigned_to = public.my_employee_id());
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.can_access_list(list_id) and created_by = public.my_employee_id()
    and (assigned_to is null or assigned_to = public.my_employee_id() or public.is_manager()));
create policy tasks_update on public.tasks for update to authenticated
  using (public.can_access_list(list_id) or assigned_to = public.my_employee_id())
  with check (public.can_access_list(list_id) or assigned_to = public.my_employee_id());
create policy tasks_delete on public.tasks for delete to authenticated
  using (public.can_access_list(list_id) and (created_by = public.my_employee_id() or public.is_manager()));

create policy steps_all on public.task_steps for all to authenticated
  using (public.can_access_task(task_id)) with check (public.can_access_task(task_id));

create policy my_day_own on public.task_my_day for all to authenticated
  using (employee_id = public.my_employee_id()) with check (employee_id = public.my_employee_id() and public.can_access_task(task_id));

grant select, insert, update, delete on public.task_lists, public.task_list_members, public.tasks, public.task_steps, public.task_my_day to service_role;
grant select, insert, delete on public.task_lists, public.task_list_members, public.task_my_day to authenticated;
grant update (name, color) on public.task_lists to authenticated;
grant select, insert, delete on public.tasks to authenticated;
-- Erledigen nur über complete_task (damit Foto-Pflicht und Wiederholung greifen)
grant update (title, notes, lang, due_date, important, assigned_to, recurrence, requires_photo, proof_path, list_id) on public.tasks to authenticated;
grant select, insert, update, delete on public.task_steps to authenticated;

-- Nur Manager dürfen Aufgaben anderen zuweisen
create function public.check_task_assignment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.assigned_to is distinct from old.assigned_to
     and new.assigned_to is not null
     and new.assigned_to <> public.my_employee_id()
     and auth.uid() is not null
     and not public.is_manager() then
    raise exception 'assign_not_allowed';
  end if;
  return new;
end $$;
create trigger tasks_check_assignment before update on public.tasks
for each row execute function public.check_task_assignment();

-- ============================================================================
-- Schulungen
-- ============================================================================

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  lang text not null default 'de',
  pass_percent int not null default 80 check (pass_percent between 0 and 100),
  published boolean not null default false,
  created_by uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.course_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  position int not null default 0,
  title text not null default '',
  body text not null default '',
  media_path text,
  media_type text check (media_type in ('pdf', 'image', 'video')),
  media_name text,
  video_url text
);
create index course_lessons_course_idx on public.course_lessons (course_id, position);

create table public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  position int not null default 0,
  question text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array'),
  correct_index int not null
);
create index quiz_questions_course_idx on public.quiz_questions (course_id, position);

create table public.course_assignments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  department_id uuid references public.departments (id) on delete cascade,
  employee_id uuid references public.employees (id) on delete cascade,
  due_date date,
  assigned_by uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((department_id is null) <> (employee_id is null))
);
create index course_assignments_course_idx on public.course_assignments (course_id);

create table public.course_progress (
  course_id uuid not null references public.courses (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  lessons_done uuid[] not null default '{}',
  quiz_score int,
  quiz_passed boolean,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (course_id, employee_id)
);

-- Ist mir dieser Kurs zugewiesen?
create function public.is_course_assigned(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.course_assignments a
    where a.course_id = p_course and (
      a.employee_id = public.my_employee_id()
      or exists (select 1 from public.employee_departments ed where ed.department_id = a.department_id and ed.employee_id = public.my_employee_id())
    )
  )
$$;

create function public.can_view_course(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.is_manager() or exists (
    select 1 from public.courses c where c.id = p_course and c.published and public.is_course_assigned(c.id)
  )
$$;

-- Meine Kurse mit Frist und Fortschritt
create function public.my_courses()
returns table (id uuid, title text, description text, lang text, due_date date, lessons bigint, lessons_done int,
               has_quiz boolean, quiz_passed boolean, completed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.title, c.description, c.lang,
    (select min(a.due_date) from public.course_assignments a where a.course_id = c.id and (
      a.employee_id = public.my_employee_id()
      or exists (select 1 from public.employee_departments ed where ed.department_id = a.department_id and ed.employee_id = public.my_employee_id()))),
    (select count(*) from public.course_lessons l where l.course_id = c.id),
    coalesce(cardinality(p.lessons_done), 0),
    exists (select 1 from public.quiz_questions q where q.course_id = c.id),
    p.quiz_passed, p.completed_at
  from public.courses c
  left join public.course_progress p on p.course_id = c.id and p.employee_id = public.my_employee_id()
  where c.published and public.is_course_assigned(c.id)
  order by p.completed_at nulls first, 5 nulls last, c.title
$$;

-- Quizfragen ohne die richtige Antwort
create function public.course_quiz(p_course uuid)
returns table (id uuid, pos int, question text, options jsonb)
language sql stable security definer set search_path = '' as $$
  select q.id, q.position, q.question, q.options from public.quiz_questions q
  where q.course_id = p_course and public.can_view_course(p_course)
  order by q.position
$$;

-- Lektion als erledigt markieren
create function public.complete_lesson(p_lesson uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.my_employee_id();
  c uuid;
begin
  select course_id into c from public.course_lessons where id = p_lesson;
  if c is null or not public.can_view_course(c) then raise exception 'not allowed'; end if;
  insert into public.course_progress (course_id, employee_id, lessons_done)
    values (c, me, array[p_lesson])
    on conflict (course_id, employee_id) do update
      set lessons_done = (select array_agg(distinct x) from unnest(public.course_progress.lessons_done || p_lesson) x);
  perform public.update_course_completion(c, me);
end $$;

create function public.update_course_completion(p_course uuid, p_employee uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  total int;
  done int;
  has_quiz boolean;
  passed boolean;
begin
  select count(*) into total from public.course_lessons where course_id = p_course;
  select coalesce(cardinality(lessons_done), 0), coalesce(quiz_passed, false) into done, passed
    from public.course_progress where course_id = p_course and employee_id = p_employee;
  select exists (select 1 from public.quiz_questions where course_id = p_course) into has_quiz;
  if done >= total and (not has_quiz or passed) then
    update public.course_progress set completed_at = coalesce(completed_at, now())
      where course_id = p_course and employee_id = p_employee;
  end if;
end $$;
revoke execute on function public.update_course_completion(uuid, uuid) from public, anon, authenticated;

-- Quiz abgeben: wird auf dem Server ausgewertet
create function public.submit_quiz(p_course uuid, p_answers int[])
returns table (score int, passed boolean, correct int[])
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.my_employee_id();
  total int;
  right_count int := 0;
  pct int;
  ok boolean;
  answers int[];
  q record;
  i int := 1;
begin
  if not public.can_view_course(p_course) then raise exception 'not allowed'; end if;
  answers := '{}';
  for q in select correct_index from public.quiz_questions where course_id = p_course order by position loop
    answers := answers || q.correct_index;
    if p_answers[i] = q.correct_index then right_count := right_count + 1; end if;
    i := i + 1;
  end loop;
  total := cardinality(answers);
  pct := case when total = 0 then 100 else round(right_count * 100.0 / total) end;
  select pct >= c.pass_percent into ok from public.courses c where c.id = p_course;
  insert into public.course_progress (course_id, employee_id, quiz_score, quiz_passed)
    values (p_course, me, pct, ok)
    on conflict (course_id, employee_id) do update
      set quiz_score = excluded.quiz_score,
          quiz_passed = public.course_progress.quiz_passed is true or excluded.quiz_passed;
  perform public.update_course_completion(p_course, me);
  -- Lösungen nur zeigen, wenn bestanden
  return query select pct, ok, case when ok then answers else null end;
end $$;

-- Für Manager: Fortschritt aller Zugewiesenen
create function public.course_report(p_course uuid)
returns table (employee_id uuid, name text, departments text, due_date date, lessons_done int, lessons bigint,
               quiz_score int, quiz_passed boolean, completed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with assigned as (
    select a.employee_id as eid, a.due_date from public.course_assignments a where a.course_id = p_course and a.employee_id is not null
    union all
    select ed.employee_id, a.due_date from public.course_assignments a
      join public.employee_departments ed on ed.department_id = a.department_id
      where a.course_id = p_course
  ), people as (
    select eid, min(due_date) as due_date from assigned group by eid
  )
  select e.id, trim(e.first_name || ' ' || e.last_name),
    (select string_agg(d.name, ', ' order by d.sort_order) from public.employee_departments ed join public.departments d on d.id = ed.department_id where ed.employee_id = e.id),
    pe.due_date, coalesce(cardinality(p.lessons_done), 0),
    (select count(*) from public.course_lessons l where l.course_id = p_course),
    p.quiz_score, p.quiz_passed, p.completed_at
  from people pe
  join public.employees e on e.id = pe.eid and e.is_active
  left join public.course_progress p on p.course_id = p_course and p.employee_id = e.id
  where public.is_manager()
  order by p.completed_at nulls first, 2
$$;

-- Für Manager: Quiz mit richtigen Antworten zum Bearbeiten
create function public.course_quiz_admin(p_course uuid)
returns setof public.quiz_questions
language sql stable security definer set search_path = '' as $$
  select * from public.quiz_questions where course_id = p_course and public.is_manager() order by position
$$;

alter table public.courses enable row level security;
alter table public.course_lessons enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.course_assignments enable row level security;
alter table public.course_progress enable row level security;

create policy courses_read on public.courses for select to authenticated using (public.can_view_course(id));
create policy courses_write on public.courses for all to authenticated using (public.is_manager()) with check (public.is_manager());
create policy lessons_read on public.course_lessons for select to authenticated using (public.can_view_course(course_id));
create policy lessons_write on public.course_lessons for all to authenticated using (public.is_manager()) with check (public.is_manager());
-- Quizfragen direkt nur für Manager (Mitarbeitende nutzen course_quiz ohne Lösungen)
create policy quiz_manage on public.quiz_questions for all to authenticated using (public.is_manager()) with check (public.is_manager());
create policy assignments_read on public.course_assignments for select to authenticated
  using (public.is_manager() or employee_id = public.my_employee_id());
create policy assignments_write on public.course_assignments for all to authenticated using (public.is_manager()) with check (public.is_manager());
create policy progress_read on public.course_progress for select to authenticated
  using (employee_id = public.my_employee_id() or public.is_manager());

grant select, insert, update, delete on public.courses, public.course_lessons, public.quiz_questions,
  public.course_assignments, public.course_progress to service_role;
grant select, insert, update, delete on public.courses, public.course_lessons, public.quiz_questions, public.course_assignments to authenticated;
grant select on public.course_progress to authenticated;

create trigger courses_touch before update on public.courses
for each row execute function public.touch_updated_at();

-- ============================================================================
-- Dateien (Supabase Storage)
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('chat', 'chat', false, 26214400),
  ('training', 'training', false, 104857600),
  ('tasks', 'tasks', false, 15728640)
on conflict (id) do nothing;

-- Chat-Dateien liegen unter <Kanal-ID>/…
create policy chat_files_read on storage.objects for select to authenticated
  using (bucket_id = 'chat' and public.is_channel_member(((storage.foldername(name))[1])::uuid));
create policy chat_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'chat' and public.is_channel_member(((storage.foldername(name))[1])::uuid));

-- Schulungsdateien liegen unter <Kurs-ID>/…
create policy training_files_read on storage.objects for select to authenticated
  using (bucket_id = 'training' and public.can_view_course(((storage.foldername(name))[1])::uuid));
create policy training_files_write on storage.objects for insert to authenticated
  with check (bucket_id = 'training' and public.is_manager());
create policy training_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'training' and public.is_manager());

-- Foto-Nachweise liegen unter <Aufgaben-ID>/…
create policy task_files_read on storage.objects for select to authenticated
  using (bucket_id = 'tasks' and public.can_access_task(((storage.foldername(name))[1])::uuid));
create policy task_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'tasks' and public.can_access_task(((storage.foldername(name))[1])::uuid));

-- ============================================================================
-- Rechte für die neuen Funktionen
-- ============================================================================

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.my_language()', 'public.is_channel_member(uuid)', 'public.channel_kind_of(uuid)',
    'public.my_channels()', 'public.open_direct_chat(uuid)', 'public.mark_channel_read(uuid)',
    'public.message_readers(uuid)', 'public.channel_member_list(uuid)',
    'public.can_access_list(uuid)', 'public.can_access_task(uuid)', 'public.complete_task(uuid, boolean)',
    'public.ensure_default_list()', 'public.is_course_assigned(uuid)', 'public.can_view_course(uuid)',
    'public.my_courses()', 'public.course_quiz(uuid)', 'public.complete_lesson(uuid)',
    'public.submit_quiz(uuid, int[])', 'public.course_report(uuid)', 'public.course_quiz_admin(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

-- Echtzeit für den Chat
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
    alter publication supabase_realtime add table public.tasks;
  end if;
end $$;
