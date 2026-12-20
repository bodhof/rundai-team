-- Rundai.Team · Stufe 1: Mitarbeitende, Abteilungen, Rollen, Push
-- Wird einmal im Supabase-Projekt ausgeführt (siehe docs/ANLEITUNG.md).

create extension if not exists pgcrypto;

-- Rollen: Mitarbeitende, Manager, Inhaber
create type public.app_role as enum ('employee', 'manager', 'owner');

-- Abteilungen ---------------------------------------------------------------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- Mitarbeitende -------------------------------------------------------------
-- Jede Person bekommt beim Anlegen ein Login (auth.users) mit ihrer Handynummer.
-- Neue Nummern können sich NICHT selbst registrieren, nur angelegte Personen.
create table public.employees (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  first_name text not null check (length(trim(first_name)) > 0),
  last_name text not null default '',
  phone text not null unique check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  email text,
  role public.app_role not null default 'employee',
  language text not null default 'de' check (language in ('de', 'en', 'ar')),
  is_active boolean not null default true,
  connecteam_id bigint unique,
  push_enabled boolean not null default true,
  quiet_hours_enabled boolean not null default false,
  quiet_from time not null default '21:00',
  quiet_to time not null default '07:00',
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employee_departments (
  employee_id uuid not null references public.employees (id) on delete cascade,
  department_id uuid not null references public.departments (id) on delete cascade,
  primary key (employee_id, department_id)
);
create index employee_departments_department_idx on public.employee_departments (department_id);

-- Push-Abos (ein Eintrag pro Gerät) -------------------------------------------
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.employees (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);
create index push_subscriptions_employee_idx on public.push_subscriptions (employee_id);

-- updated_at automatisch setzen
create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger employees_touch before update on public.employees
for each row execute function public.touch_updated_at();

-- Hilfsfunktionen für die Zugriffsregeln ---------------------------------------
create function public.my_employee_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.employees where user_id = auth.uid() and is_active
$$;

create function public.my_role() returns public.app_role
language sql stable security definer set search_path = '' as $$
  select role from public.employees where user_id = auth.uid() and is_active
$$;

create function public.is_manager() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(public.my_role() in ('manager', 'owner'), false)
$$;

-- Kolleginnen und Kollegen ohne private Daten (Telefon, E-Mail) – für Chat und Aufgaben
create function public.list_colleagues()
returns table (id uuid, first_name text, last_name text, role public.app_role, department_ids uuid[])
language sql stable security definer set search_path = '' as $$
  select e.id, e.first_name, e.last_name, e.role,
         coalesce(array_agg(ed.department_id) filter (where ed.department_id is not null), '{}')
  from public.employees e
  left join public.employee_departments ed on ed.employee_id = e.id
  where e.is_active and public.my_employee_id() is not null
  group by e.id
  order by e.first_name, e.last_name
$$;

-- Push-Abo für das eigene Gerät speichern (übernimmt ein Gerät auch, wenn vorher jemand anderes angemeldet war)
create function public.register_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_user_agent text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := public.my_employee_id();
begin
  if me is null then
    raise exception 'not allowed';
  end if;
  insert into public.push_subscriptions (employee_id, endpoint, p256dh, auth, user_agent)
  values (me, p_endpoint, p_p256dh, p_auth, p_user_agent)
  on conflict (endpoint) do update
    set employee_id = excluded.employee_id, p256dh = excluded.p256dh,
        auth = excluded.auth, user_agent = excluded.user_agent;
end $$;

-- Zugriffsregeln (Row Level Security) -------------------------------------------
alter table public.departments enable row level security;
alter table public.employees enable row level security;
alter table public.employee_departments enable row level security;
alter table public.push_subscriptions enable row level security;

-- Abteilungen: alle aktiven Personen sehen sie, Manager pflegen sie
create policy departments_read on public.departments for select to authenticated
  using (public.my_employee_id() is not null);
create policy departments_insert on public.departments for insert to authenticated
  with check (public.is_manager());
create policy departments_update on public.departments for update to authenticated
  using (public.is_manager()) with check (public.is_manager());
create policy departments_delete on public.departments for delete to authenticated
  using (public.is_manager());

-- Mitarbeitende: eigenes Profil sehen; Manager sehen alle.
-- Anlegen, Ändern von Name/Nummer/Rolle und Sperren nur über die Server-Funktion "admin-employees".
create policy employees_read on public.employees for select to authenticated
  using ((user_id = auth.uid() and is_active) or public.is_manager());
create policy employees_update_self on public.employees for update to authenticated
  using (user_id = auth.uid() and is_active) with check (user_id = auth.uid() and is_active);

revoke insert, update, delete on public.employees from anon, authenticated;
grant update (language, push_enabled, quiet_hours_enabled, quiet_from, quiet_to, onboarded_at)
  on public.employees to authenticated;

create policy employee_departments_read on public.employee_departments for select to authenticated
  using (employee_id = public.my_employee_id() or public.is_manager());
revoke insert, update, delete on public.employee_departments from anon, authenticated;

-- Push-Abos: nur die eigenen
create policy push_read_own on public.push_subscriptions for select to authenticated
  using (employee_id = public.my_employee_id());
create policy push_delete_own on public.push_subscriptions for delete to authenticated
  using (employee_id = public.my_employee_id());
revoke insert, update on public.push_subscriptions from anon, authenticated;

revoke execute on function public.list_colleagues() from public, anon;
revoke execute on function public.register_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.list_colleagues() to authenticated;
grant execute on function public.register_push_subscription(text, text, text, text) to authenticated;

-- Startabteilungen
insert into public.departments (name, sort_order) values
  ('Rezeption', 1), ('Service', 2), ('Küche', 3), ('Housekeeping', 4),
  ('Wellness', 5), ('Spüler', 6), ('Hausmeister', 7), ('Brennerei', 8);
