-- Rundai.Team – Erweiterung nach den ersten Rückmeldungen
-- Neuigkeiten (Newsfeed) mit Umfragen, Adressbuch, Geburtstage und Jubiläen,
-- Bilder an Aufgaben, Wiederholung "alle X Wochen/Monate",
-- Pflichtschulungen mit Wiederholungsintervall und automatischen Erinnerungen.

-- ============================================================================
-- Mitarbeitende: Eintrittsdatum, Geburtstag, Funktion, Sichtbarkeit im Adressbuch
-- ============================================================================

alter table public.employees
  add column birthday date,
  add column hire_date date,
  add column job_title text not null default '',
  add column phone_visible boolean not null default true,
  add column birthday_visible boolean not null default true;

grant update (phone_visible, birthday_visible) on public.employees to authenticated;

-- Heute in Bayern
create function public.today_local() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Berlin')::date
$$;

-- Nächster Jahrestag eines Datums ab heute (29. Februar → 28. Februar in Nicht-Schaltjahren)
create function public.next_anniversary(p_date date, p_from date) returns date
language plpgsql immutable set search_path = '' as $$
declare
  y int := extract(year from p_from);
  d date;
begin
  for i in 0..1 loop
    d := make_date(y + i, extract(month from p_date)::int, 1)
         + (least(extract(day from p_date)::int,
                  extract(day from (make_date(y + i, extract(month from p_date)::int, 1) + interval '1 month - 1 day'))::int) - 1);
    if d >= p_from then return d; end if;
  end loop;
  return d;
end $$;

-- Adressbuch: Telefon und E-Mail nur, wenn die Person das erlaubt (Manager sehen sie immer)
create function public.address_book()
returns table (id uuid, first_name text, last_name text, job_title text, role public.app_role,
               department_ids uuid[], phone text, email text, birthday_md text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.first_name, e.last_name, e.job_title, e.role,
    coalesce((select array_agg(ed.department_id) from public.employee_departments ed where ed.employee_id = e.id), '{}'),
    case when e.phone_visible or public.is_manager() then e.phone end,
    case when e.phone_visible or public.is_manager() then e.email end,
    case when e.birthday_visible and e.birthday is not null then to_char(e.birthday, 'MM-DD') end
  from public.employees e
  where e.is_active and public.my_employee_id() is not null
  order by e.first_name, e.last_name
$$;

-- Geburtstage und Dienstjubiläen der nächsten Tage (Alter wird nicht verraten)
create function public.upcoming_celebrations(p_days int default 7)
returns table (employee_id uuid, name text, kind text, day date, years int)
language sql stable security definer set search_path = '' as $$
  with base as (select public.today_local() as today)
  select * from (
    select e.id, trim(e.first_name || ' ' || e.last_name), 'birthday'::text,
           public.next_anniversary(e.birthday, b.today), null::int
    from public.employees e, base b
    where e.is_active and e.birthday is not null and e.birthday_visible
    union all
    select e.id, trim(e.first_name || ' ' || e.last_name), 'anniversary'::text,
           public.next_anniversary(e.hire_date, b.today),
           extract(year from public.next_anniversary(e.hire_date, b.today))::int - extract(year from e.hire_date)::int
    from public.employees e, base b
    where e.is_active and e.hire_date is not null and e.hire_date < b.today
  ) x (employee_id, name, kind, day, years)
  where public.my_employee_id() is not null
    and x.day <= (select today from base) + p_days
    and (x.kind = 'birthday' or x.years > 0)
  order by x.day, x.name
$$;

-- ============================================================================
-- Neuigkeiten (Newsfeed) und Umfragen
-- ============================================================================

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid references public.employees (id) on delete set null,
  body text not null default '',
  lang text not null default 'de',
  image_path text,
  department_id uuid references public.departments (id) on delete cascade, -- leer = an alle
  pinned boolean not null default false,
  poll_options jsonb check (poll_options is null or (jsonb_typeof(poll_options) = 'array' and jsonb_array_length(poll_options) between 2 and 10)),
  poll_multi boolean not null default false,
  poll_anonymous boolean not null default false,
  poll_closes_at timestamptz,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  check (length(trim(body)) > 0 or image_path is not null)
);
create index posts_created_idx on public.posts (created_at desc);

create table public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, employee_id)
);

create table public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid references public.employees (id) on delete cascade,
  body text not null check (length(trim(body)) > 0),
  lang text not null default 'de',
  created_at timestamptz not null default now()
);
create index post_comments_post_idx on public.post_comments (post_id, created_at);

create table public.poll_votes (
  post_id uuid not null references public.posts (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  option_index int not null,
  created_at timestamptz not null default now(),
  primary key (post_id, employee_id, option_index)
);

create function public.can_see_post(p_post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.posts p
    where p.id = p_post and public.my_employee_id() is not null and (
      p.department_id is null or public.is_manager()
      or exists (select 1 from public.employee_departments ed where ed.department_id = p.department_id and ed.employee_id = public.my_employee_id())
    )
  )
$$;

-- Der Feed mit allem, was die Karte braucht
create function public.feed(p_before timestamptz default null, p_pinned boolean default false, p_limit int default 20)
returns table (id uuid, author_id uuid, author_name text, body text, lang text, image_path text,
               department_id uuid, department_name text, pinned boolean, created_at timestamptz, edited_at timestamptz,
               likes int, liked boolean, comments int,
               poll_options jsonb, poll_multi boolean, poll_anonymous boolean, poll_closes_at timestamptz,
               poll_counts int[], my_votes int[], voters int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.author_id, trim(a.first_name || ' ' || a.last_name), p.body, p.lang, p.image_path,
    p.department_id, d.name, p.pinned, p.created_at, p.edited_at,
    (select count(*)::int from public.post_likes l where l.post_id = p.id),
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.employee_id = public.my_employee_id()),
    (select count(*)::int from public.post_comments c where c.post_id = p.id),
    p.poll_options, p.poll_multi, p.poll_anonymous, p.poll_closes_at,
    case when p.poll_options is not null then
      (select array_agg((select count(*)::int from public.poll_votes v where v.post_id = p.id and v.option_index = i) order by i)
       from generate_series(0, jsonb_array_length(p.poll_options) - 1) i) end,
    case when p.poll_options is not null then
      coalesce((select array_agg(v.option_index order by v.option_index) from public.poll_votes v
                where v.post_id = p.id and v.employee_id = public.my_employee_id()), '{}') end,
    case when p.poll_options is not null then
      (select count(distinct v.employee_id)::int from public.poll_votes v where v.post_id = p.id) end
  from public.posts p
  left join public.employees a on a.id = p.author_id
  left join public.departments d on d.id = p.department_id
  where public.can_see_post(p.id)
    and (p_before is null or p.created_at < p_before)
    and (not p_pinned or p.pinned)
  order by p.created_at desc
  limit least(greatest(p_limit, 1), 50)
$$;

-- Abstimmen (ersetzt die eigene vorherige Stimme)
create function public.vote_poll(p_post uuid, p_options int[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.posts;
  me uuid := public.my_employee_id();
  n int;
begin
  if not public.can_see_post(p_post) then raise exception 'not allowed'; end if;
  select * into p from public.posts where id = p_post;
  if p.poll_options is null then raise exception 'no_poll'; end if;
  if p.poll_closes_at is not null and p.poll_closes_at < now() then raise exception 'poll_closed'; end if;
  n := jsonb_array_length(p.poll_options);
  if exists (select 1 from unnest(p_options) o where o < 0 or o >= n) then raise exception 'invalid_option'; end if;
  if not p.poll_multi and cardinality(p_options) > 1 then raise exception 'single_choice'; end if;
  delete from public.poll_votes where post_id = p_post and employee_id = me;
  insert into public.poll_votes (post_id, employee_id, option_index)
    select p_post, me, o from (select distinct unnest(p_options) o) x;
end $$;

-- Wer hat wofür gestimmt (bei anonymen Umfragen niemand)
create function public.poll_voters(p_post uuid)
returns table (option_index int, name text)
language sql stable security definer set search_path = '' as $$
  select v.option_index, trim(e.first_name || ' ' || e.last_name)
  from public.poll_votes v
  join public.posts p on p.id = v.post_id and not p.poll_anonymous
  join public.employees e on e.id = v.employee_id
  where v.post_id = p_post and public.can_see_post(p_post)
  order by v.option_index, 2
$$;

-- Kommentare mit Namen
create function public.post_comment_list(p_post uuid)
returns table (id uuid, author_id uuid, author_name text, body text, lang text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.author_id, trim(e.first_name || ' ' || e.last_name), c.body, c.lang, c.created_at
  from public.post_comments c
  left join public.employees e on e.id = c.author_id
  where c.post_id = p_post and public.can_see_post(p_post)
  order by c.created_at
$$;

alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.poll_votes enable row level security;

-- Prüft die Zeile direkt (nicht per Nachschlagen), damit auch ein gerade eingefügter Beitrag lesbar ist
create policy posts_read on public.posts for select to authenticated
  using (public.my_employee_id() is not null and (
    department_id is null or public.is_manager()
    or exists (select 1 from public.employee_departments ed where ed.department_id = posts.department_id and ed.employee_id = public.my_employee_id())));
create policy posts_insert on public.posts for insert to authenticated
  with check (public.is_manager() and author_id = public.my_employee_id());
create policy posts_update on public.posts for update to authenticated using (public.is_manager()) with check (public.is_manager());
create policy posts_delete on public.posts for delete to authenticated using (public.is_manager());

create policy likes_read on public.post_likes for select to authenticated using (public.can_see_post(post_id));
create policy likes_insert on public.post_likes for insert to authenticated
  with check (employee_id = public.my_employee_id() and public.can_see_post(post_id));
create policy likes_delete on public.post_likes for delete to authenticated using (employee_id = public.my_employee_id());

create policy comments_read on public.post_comments for select to authenticated using (public.can_see_post(post_id));
create policy comments_insert on public.post_comments for insert to authenticated
  with check (author_id = public.my_employee_id() and public.can_see_post(post_id));
create policy comments_delete on public.post_comments for delete to authenticated
  using (author_id = public.my_employee_id() or public.is_manager());

-- Stimmen nur über vote_poll; lesen nur die eigenen
create policy votes_read_own on public.poll_votes for select to authenticated using (employee_id = public.my_employee_id());

grant select, insert, update, delete on public.posts, public.post_likes, public.post_comments, public.poll_votes to service_role;
grant select, insert, delete on public.posts, public.post_likes, public.post_comments to authenticated;
grant update (body, lang, image_path, department_id, pinned, poll_closes_at, edited_at) on public.posts to authenticated;
grant select on public.poll_votes to authenticated;

-- Bilder für Beiträge liegen unter <Beitrags-ID>/…
insert into storage.buckets (id, name, public, file_size_limit)
values ('feed', 'feed', false, 15728640)
on conflict (id) do nothing;

create policy feed_files_read on storage.objects for select to authenticated
  using (bucket_id = 'feed' and public.can_see_post(((storage.foldername(name))[1])::uuid));
create policy feed_files_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'feed' and public.is_manager());
create policy feed_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'feed' and public.is_manager());

-- ============================================================================
-- Aufgaben: Bilder anhängen, Wiederholung alle X Tage/Wochen/Monate
-- ============================================================================

alter table public.tasks add column recurrence_interval int not null default 1 check (recurrence_interval between 1 and 99);
grant update (recurrence_interval) on public.tasks to authenticated;

create table public.task_attachments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  path text not null,
  name text not null default '',
  type text not null default 'image' check (type in ('image', 'file')),
  created_by uuid references public.employees (id) on delete set null,
  created_at timestamptz not null default now()
);
create index task_attachments_task_idx on public.task_attachments (task_id);

alter table public.task_attachments enable row level security;
create policy task_att_read on public.task_attachments for select to authenticated using (public.can_access_task(task_id));
create policy task_att_insert on public.task_attachments for insert to authenticated
  with check (public.can_access_task(task_id) and created_by = public.my_employee_id());
create policy task_att_delete on public.task_attachments for delete to authenticated
  using (public.can_access_task(task_id) and (created_by = public.my_employee_id() or public.is_manager()));
grant select, insert, delete on public.task_attachments to authenticated;
grant select, insert, update, delete on public.task_attachments to service_role;

create or replace function public.complete_task(p_task uuid, p_done boolean default true) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  t public.tasks;
  me uuid := public.my_employee_id();
  next_id uuid;
  next_due date;
  base date;
  n int;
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
    base := public.today_local();
    n := greatest(coalesce(t.recurrence_interval, 1), 1);
    next_due := coalesce(t.due_date, base);
    loop
      next_due := case t.recurrence
        when 'daily' then next_due + n
        when 'weekly' then next_due + 7 * n
        when 'monthly' then (next_due + make_interval(months => n))::date
        when 'weekdays' then next_due + case extract(isodow from next_due) when 5 then 3 when 6 then 2 else 1 end
      end;
      exit when next_due > base;
    end loop;
    insert into public.tasks (list_id, title, notes, lang, due_date, important, assigned_to, recurrence, recurrence_interval, requires_photo, created_by)
      values (t.list_id, t.title, t.notes, t.lang, next_due, t.important, t.assigned_to, t.recurrence, n, t.requires_photo, t.created_by)
      returning id into next_id;
    insert into public.task_steps (task_id, title, position)
      select next_id, s.title, s.position from public.task_steps s where s.task_id = p_task;
    update public.tasks set recurrence = null where id = p_task;
  end if;
  return next_id;
end $$;

-- ============================================================================
-- Pflichtschulungen: wer, bis wann, wie oft wiederholen, Erinnerungen
-- ============================================================================

alter table public.courses
  add column repeat_months int check (repeat_months between 1 and 60),   -- leer = einmalig
  add column due_days int not null default 14 check (due_days between 1 and 365); -- Zeit zum Erledigen ab Zuweisung

alter table public.course_assignments add column all_staff boolean not null default false;
alter table public.course_assignments drop constraint course_assignments_check;
alter table public.course_assignments add constraint course_assignments_target_check
  check ((department_id is not null)::int + (employee_id is not null)::int + all_staff::int = 1);

-- Verlauf aller Abschlüsse (Nachweis, auch wenn eine Schulung wiederholt wird)
create table public.course_completions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  completed_at timestamptz not null default now(),
  quiz_score int
);
create index course_completions_idx on public.course_completions (course_id, employee_id);
alter table public.course_completions enable row level security;
create policy completions_read on public.course_completions for select to authenticated
  using (employee_id = public.my_employee_id() or public.is_manager());
grant select on public.course_completions to authenticated;
grant select, insert, delete on public.course_completions to service_role;

-- Versendete Erinnerungen (damit niemand doppelt erinnert wird)
create table public.course_reminders (
  course_id uuid not null references public.courses (id) on delete cascade,
  employee_id uuid not null references public.employees (id) on delete cascade,
  sent_on date not null,
  primary key (course_id, employee_id, sent_on)
);
alter table public.course_reminders enable row level security;
grant select, insert, delete on public.course_reminders to service_role;

create or replace function public.is_course_assigned(p_course uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.my_employee_id() is not null and exists (
    select 1 from public.course_assignments a
    where a.course_id = p_course and (
      a.all_staff
      or a.employee_id = public.my_employee_id()
      or exists (select 1 from public.employee_departments ed where ed.department_id = a.department_id and ed.employee_id = public.my_employee_id())
    )
  )
$$;

-- Stand jeder Pflichtschulung für jede zugewiesene Person.
-- status: open (offen), overdue (überfällig), done (erledigt und gültig)
-- due_date: Frist; bei erledigten, wiederkehrenden Schulungen das Datum der nächsten Auffrischung
create function public.course_status_all(p_course uuid default null, p_employee uuid default null)
returns table (course_id uuid, employee_id uuid, due_date date, status text, completed_at timestamptz,
               valid_until date, lessons_done int, quiz_score int, quiz_passed boolean)
language sql stable security definer set search_path = '' as $$
  with pairs as (
    select a.course_id, e.id as employee_id, min(a.due_date) as fixed_due,
           min(greatest(a.created_at, e.created_at) at time zone 'Europe/Berlin')::date as since
    from public.course_assignments a
    join public.courses c on c.id = a.course_id and c.published
    join public.employees e on e.is_active and (
      a.all_staff or a.employee_id = e.id
      or exists (select 1 from public.employee_departments ed where ed.department_id = a.department_id and ed.employee_id = e.id))
    where (p_course is null or a.course_id = p_course) and (p_employee is null or e.id = p_employee)
    group by a.course_id, e.id
  ), s as (
    select p.course_id, p.employee_id, pr.completed_at, pr.lessons_done, pr.quiz_score, pr.quiz_passed,
      case when pr.completed_at is not null and c.repeat_months is not null
        then ((pr.completed_at at time zone 'Europe/Berlin')::date + make_interval(months => c.repeat_months))::date end as valid_until,
      coalesce(p.fixed_due, p.since + c.due_days) as first_due
    from pairs p
    join public.courses c on c.id = p.course_id
    left join public.course_progress pr on pr.course_id = p.course_id and pr.employee_id = p.employee_id
  )
  select s.course_id, s.employee_id,
    case when s.completed_at is not null then s.valid_until else s.first_due end,
    case
      when s.completed_at is not null and (s.valid_until is null or s.valid_until > public.today_local()) then 'done'
      when s.completed_at is not null then case when s.valid_until < public.today_local() then 'overdue' else 'open' end
      when s.first_due < public.today_local() then 'overdue'
      else 'open'
    end,
    s.completed_at, s.valid_until,
    -- Abgelaufene Durchgänge zählen wieder von vorn
    case when s.completed_at is not null and s.valid_until is not null and s.valid_until <= public.today_local()
      then 0 else coalesce(cardinality(s.lessons_done), 0) end,
    s.quiz_score, s.quiz_passed
  from s
$$;
revoke execute on function public.course_status_all(uuid, uuid) from public, anon, authenticated;
grant execute on function public.course_status_all(uuid, uuid) to service_role;

-- Abgelaufenen Durchgang zurücksetzen, damit die Schulung neu gemacht werden kann
create function public.start_course(p_course uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.my_employee_id();
begin
  if not public.can_view_course(p_course) then raise exception 'not allowed'; end if;
  update public.course_progress pr
    set lessons_done = '{}', quiz_score = null, quiz_passed = null, completed_at = null, started_at = now()
  from public.courses c
  where pr.course_id = p_course and pr.employee_id = me and c.id = p_course
    and c.repeat_months is not null and pr.completed_at is not null
    and ((pr.completed_at at time zone 'Europe/Berlin')::date + make_interval(months => c.repeat_months))::date <= public.today_local();
end $$;

create or replace function public.complete_lesson(p_lesson uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.my_employee_id();
  c uuid;
begin
  select course_id into c from public.course_lessons where id = p_lesson;
  if c is null or not public.can_view_course(c) then raise exception 'not allowed'; end if;
  perform public.start_course(c);
  insert into public.course_progress (course_id, employee_id, lessons_done)
    values (c, me, array[p_lesson])
    on conflict (course_id, employee_id) do update
      set lessons_done = (select array_agg(distinct x) from unnest(public.course_progress.lessons_done || p_lesson) x);
  perform public.update_course_completion(c, me);
end $$;

create or replace function public.update_course_completion(p_course uuid, p_employee uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  total int;
  done int;
  has_quiz boolean;
  passed boolean;
  score int;
begin
  select count(*) into total from public.course_lessons where course_id = p_course;
  select coalesce(cardinality(lessons_done), 0), coalesce(quiz_passed, false), quiz_score into done, passed, score
    from public.course_progress where course_id = p_course and employee_id = p_employee;
  select exists (select 1 from public.quiz_questions where course_id = p_course) into has_quiz;
  if done >= total and (not has_quiz or passed) then
    update public.course_progress set completed_at = now()
      where course_id = p_course and employee_id = p_employee and completed_at is null;
    if found then
      insert into public.course_completions (course_id, employee_id, quiz_score) values (p_course, p_employee, score);
    end if;
  end if;
end $$;
revoke execute on function public.update_course_completion(uuid, uuid) from public, anon, authenticated;

create or replace function public.submit_quiz(p_course uuid, p_answers int[])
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
  perform public.start_course(p_course);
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
  return query select pct, ok, case when ok then answers else null end;
end $$;

drop function public.my_courses();
create function public.my_courses()
returns table (id uuid, title text, description text, lang text, due_date date, lessons bigint, lessons_done int,
               has_quiz boolean, quiz_passed boolean, completed_at timestamptz, status text, valid_until date, repeat_months int)
language sql stable security definer set search_path = '' as $$
  select c.id, c.title, c.description, c.lang, s.due_date,
    (select count(*) from public.course_lessons l where l.course_id = c.id),
    s.lessons_done,
    exists (select 1 from public.quiz_questions q where q.course_id = c.id),
    case when s.status = 'done' then s.quiz_passed end,
    case when s.status = 'done' then s.completed_at end,
    s.status, s.valid_until, c.repeat_months
  from public.course_status_all(null, public.my_employee_id()) s
  join public.courses c on c.id = s.course_id
  where public.my_employee_id() is not null
  order by case s.status when 'overdue' then 0 when 'open' then 1 else 2 end, s.due_date nulls last, c.title
$$;

drop function public.course_report(uuid);
create function public.course_report(p_course uuid)
returns table (employee_id uuid, name text, departments text, due_date date, lessons_done int, lessons bigint,
               quiz_score int, quiz_passed boolean, completed_at timestamptz, status text, valid_until date,
               last_reminded date)
language sql stable security definer set search_path = '' as $$
  select e.id, trim(e.first_name || ' ' || e.last_name),
    (select string_agg(d.name, ', ' order by d.sort_order) from public.employee_departments ed join public.departments d on d.id = ed.department_id where ed.employee_id = e.id),
    s.due_date, s.lessons_done,
    (select count(*) from public.course_lessons l where l.course_id = p_course),
    s.quiz_score, s.quiz_passed, s.completed_at, s.status, s.valid_until,
    (select max(r.sent_on) from public.course_reminders r where r.course_id = p_course and r.employee_id = e.id)
  from public.course_status_all(p_course, null) s
  join public.employees e on e.id = s.employee_id
  where public.is_manager()
  order by case s.status when 'overdue' then 0 when 'open' then 1 else 2 end, 2
$$;

-- Übersicht für die Verwaltung: je Kurs, wie viele offen, überfällig, erledigt
create function public.course_overview()
returns table (course_id uuid, assigned int, done int, open int, overdue int)
language sql stable security definer set search_path = '' as $$
  select s.course_id, count(*)::int,
    count(*) filter (where s.status = 'done')::int,
    count(*) filter (where s.status = 'open')::int,
    count(*) filter (where s.status = 'overdue')::int
  from public.course_status_all(null, null) s
  where public.is_manager()
  group by s.course_id
$$;

-- Für die tägliche Erinnerung: wer heute erinnert werden soll
--   7 Tage, 1 Tag vor der Frist und am Tag selbst; danach alle 3 Tage, solange überfällig;
--   bei wiederkehrenden Schulungen zusätzlich 14 Tage, bevor die Gültigkeit endet.
create function public.course_reminders_due()
returns table (course_id uuid, employee_id uuid, title text, due_date date, status text)
language sql stable security definer set search_path = '' as $$
  select s.course_id, s.employee_id, c.title, s.due_date, s.status
  from public.course_status_all(null, null) s
  join public.courses c on c.id = s.course_id
  where s.due_date is not null
    and not exists (select 1 from public.course_reminders r
                    where r.course_id = s.course_id and r.employee_id = s.employee_id and r.sent_on = public.today_local())
    and (
      (s.status = 'open' and s.due_date - public.today_local() in (7, 1, 0))
      or (s.status = 'overdue' and (public.today_local() - s.due_date) % 3 = 1)
      or (s.status = 'done' and s.due_date - public.today_local() = 14)
    )
$$;
revoke execute on function public.course_reminders_due() from public, anon, authenticated;
grant execute on function public.course_reminders_due() to service_role;

-- ============================================================================
-- Rechte
-- ============================================================================

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.address_book()', 'public.upcoming_celebrations(int)', 'public.can_see_post(uuid)',
    'public.feed(timestamptz, boolean, int)', 'public.vote_poll(uuid, int[])', 'public.poll_voters(uuid)',
    'public.post_comment_list(uuid)', 'public.start_course(uuid)', 'public.my_courses()',
    'public.course_report(uuid)', 'public.course_overview()', 'public.complete_task(uuid, boolean)',
    'public.complete_lesson(uuid)', 'public.submit_quiz(uuid, int[])', 'public.is_course_assigned(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
grant execute on function public.today_local() to authenticated, service_role;
grant execute on function public.next_anniversary(date, date) to authenticated, service_role;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.posts;
  end if;
end $$;
