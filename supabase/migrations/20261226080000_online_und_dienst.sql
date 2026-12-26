-- "Zuletzt online" und "Im Dienst" im Team-Adressbuch: gespeichert wird nur der aktuelle Stand, kein Verlauf.
-- "Im Dienst" schaltet jede Person selbst; ein Standort wird nicht abgefragt.

-- Eigene Tabelle, damit die häufigen Meldungen der App die Personaldaten nicht berühren (updated_at, Trigger).
-- Lesen darf jede Person nur den eigenen Eintrag, die anderen nur über address_book().
-- Geschrieben wird nur über touch_last_seen() und set_on_duty().
create table public.employee_presence (
  employee_id uuid primary key references public.employees (id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  on_duty_until timestamptz   -- leer oder vorbei = nicht im Dienst
);
alter table public.employee_presence enable row level security;
revoke all on public.employee_presence from anon, authenticated;
grant select on public.employee_presence to authenticated;
create policy presence_read_own on public.employee_presence for select to authenticated
  using (employee_id = public.my_employee_id());
grant select, insert, update, delete on public.employee_presence to service_role;

alter table public.employees
  add column last_seen_visible boolean not null default true,
  add column push_only_on_duty boolean not null default false;
grant update (last_seen_visible, push_only_on_duty) on public.employees to authenticated;

-- Die App meldet sich, solange sie geöffnet ist. Höchstens ein Schreibvorgang pro Minute und Person.
create function public.touch_last_seen() returns void
language sql security definer set search_path = '' as $$
  insert into public.employee_presence as p (employee_id)
  select me from public.my_employee_id() as me where me is not null
  on conflict (employee_id) do update set last_seen_at = now()
    where p.last_seen_at < now() - interval '1 minute'
$$;

-- Im Dienst an- oder abschalten. Endet nach 12 Stunden von selbst, falls jemand das Ausschalten vergisst.
create function public.set_on_duty(p_on boolean) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.my_employee_id();
  v_until timestamptz := case when p_on then now() + interval '12 hours' end;
begin
  if me is null then
    raise exception 'not allowed';
  end if;
  insert into public.employee_presence (employee_id, on_duty_until) values (me, v_until)
  on conflict (employee_id) do update set on_duty_until = excluded.on_duty_until;
  return v_until;
end $$;

-- Adressbuch zusätzlich mit "im Dienst" (ohne Uhrzeit) und "zuletzt online", wenn die Person das erlaubt (Manager sehen es immer).
-- Neue Rückgabespalte: Funktion muss neu angelegt werden, Rechte danach neu vergeben.
drop function public.address_book();
create function public.address_book()
returns table (id uuid, first_name text, last_name text, job_title text, role public.app_role,
               department_ids uuid[], phone text, email text, birthday_md text, last_seen_at timestamptz,
               on_duty boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.first_name, e.last_name, e.job_title, e.role,
    coalesce((select array_agg(ed.department_id) from public.employee_departments ed where ed.employee_id = e.id), '{}'),
    case when e.phone_visible or public.is_manager() then e.phone end,
    case when e.phone_visible or public.is_manager() then e.email end,
    case when e.birthday_visible and e.birthday is not null then to_char(e.birthday, 'MM-DD') end,
    case when e.last_seen_visible or public.is_manager() then p.last_seen_at end,
    coalesce(p.on_duty_until > now(), false)
  from public.employees e
  left join public.employee_presence p on p.employee_id = e.id
  where e.is_active and public.my_employee_id() is not null
  order by e.first_name, e.last_name
$$;

revoke execute on function public.touch_last_seen(), public.set_on_duty(boolean), public.address_book() from public, anon;
grant execute on function public.touch_last_seen(), public.set_on_duty(boolean), public.address_book() to authenticated, service_role;
