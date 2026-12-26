-- Glückwünsche zu Geburtstagen und Dienstjubiläen.
-- Angezeigt wird ab drei Tage vorher bis einschließlich des Tages, nur in dieser Zeit kann man gratulieren.

create table public.celebration_wishes (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade, -- wer gefeiert wird
  kind text not null check (kind in ('birthday', 'anniversary')),
  day date not null, -- Tag der Feier, damit jedes Jahr neu gratuliert wird
  author_id uuid not null references public.employees (id) on delete cascade,
  body text not null check (length(trim(body)) between 1 and 500),
  lang text not null default 'de',
  created_at timestamptz not null default now()
);
create index celebration_wishes_idx on public.celebration_wishes (employee_id, kind, day, created_at);

-- Neu: Standard 3 statt 7 Tage, dazu die Zahl der Glückwünsche
drop function public.upcoming_celebrations(int);
create function public.upcoming_celebrations(p_days int default 3)
returns table (employee_id uuid, name text, kind text, day date, years int, wishes int)
language sql stable security definer set search_path = '' as $$
  with base as (select public.today_local() as today)
  select x.*,
    (select count(*)::int from public.celebration_wishes w
     where w.employee_id = x.employee_id and w.kind = x.kind and w.day = x.day)
  from (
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

-- Steht diese Feier gerade auf der Startseite?
create function public.is_celebrating(p_employee uuid, p_kind text, p_day date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.upcoming_celebrations(3) c
    where c.employee_id = p_employee and c.kind = p_kind and c.day = p_day)
$$;

-- Glückwünsche mit Namen
create function public.celebration_wish_list(p_employee uuid, p_kind text, p_day date)
returns table (id uuid, author_id uuid, author_name text, body text, lang text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select w.id, w.author_id, trim(e.first_name || ' ' || e.last_name), w.body, w.lang, w.created_at
  from public.celebration_wishes w
  join public.employees e on e.id = w.author_id
  where w.employee_id = p_employee and w.kind = p_kind and w.day = p_day
    and public.is_celebrating(p_employee, p_kind, p_day)
  order by w.created_at
$$;

alter table public.celebration_wishes enable row level security;

-- Gelesen wird über celebration_wish_list; direkt sichtbar ist nur, was man auch löschen darf
create policy wishes_read on public.celebration_wishes for select to authenticated
  using (author_id = public.my_employee_id() or public.is_manager());
create policy wishes_insert on public.celebration_wishes for insert to authenticated
  with check (author_id = public.my_employee_id() and employee_id <> author_id
    and public.is_celebrating(employee_id, kind, day));
create policy wishes_delete on public.celebration_wishes for delete to authenticated
  using (author_id = public.my_employee_id() or public.is_manager());

grant select, insert, delete on public.celebration_wishes to authenticated;
grant select, insert, update, delete on public.celebration_wishes to service_role;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.upcoming_celebrations(int)', 'public.is_celebrating(uuid, text, date)',
    'public.celebration_wish_list(uuid, text, date)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
