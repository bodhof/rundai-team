-- Anmeldung mit festem Code, falls keine SMS ankommt.
-- Der Code selbst wird nirgends gespeichert, nur ein Prüfwert (bcrypt). Beide Tabellen und Funktionen
-- sind nur für die Server-Funktionen (service_role) erreichbar, nicht für die App.

create table public.login_codes (
  employee_id uuid primary key references public.employees (id) on delete cascade,
  code_hash text not null
);

-- Fehlversuche je Handynummer, auch für unbekannte Nummern: So verrät die Sperre nicht, wer hier arbeitet.
create table public.login_code_attempts (
  phone text primary key,
  failed int not null default 0,
  last_attempt_at timestamptz not null default now(),
  locked_until timestamptz
);

alter table public.login_codes enable row level security;
alter table public.login_code_attempts enable row level security;
revoke all on public.login_codes, public.login_code_attempts from public, anon, authenticated;
grant select, insert, update, delete on public.login_codes, public.login_code_attempts to service_role;

-- Seit wann es einen Code gibt, darf die Verwaltung sehen. Lesen regelt employees_read, ändern darf es die App nicht.
alter table public.employees add column login_code_set_at timestamptz;

-- Code vergeben oder erneuern. null löscht ihn. Hebt auch eine Sperre nach Fehlversuchen auf.
create function public.set_login_code(p_employee_id uuid, p_code text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_code is null then
    delete from public.login_codes where employee_id = p_employee_id;
  else
    if p_code !~ '^[0-9]{8}$' then
      raise exception 'code_invalid';
    end if;
    insert into public.login_codes (employee_id, code_hash)
    values (p_employee_id, extensions.crypt(p_code, extensions.gen_salt('bf', 10)))
    on conflict (employee_id) do update set code_hash = excluded.code_hash;
  end if;
  update public.employees
  set login_code_set_at = case when p_code is null then null else now() end
  where id = p_employee_id;
  delete from public.login_code_attempts a using public.employees e
  where e.id = p_employee_id and a.phone = e.phone;
end $$;

-- Prüft Handynummer und Code. Ergebnis:
--   ok            Anmeldung erlaubt, user_id ist gesetzt
--   wrong         Nummer unbekannt, kein Code vergeben oder Code falsch (absichtlich nicht unterschieden)
--   locked        zu viele Fehlversuche
--   not_released  Code richtig, aber Person gesperrt oder Zugang noch nicht freigeschaltet
-- Ab dem 5. Fehlversuch 15 Minuten Pause, danach verdoppelt sie sich mit jedem weiteren bis zu 24 Stunden.
create function public.check_login_code(p_phone text, p_code text)
returns table (status text, user_id uuid)
language plpgsql security definer set search_path = '' as $$
declare
  att public.login_code_attempts;
  emp record;
  matches boolean;
begin
  -- Alte Einträge aufräumen, damit die Tabelle nicht wächst
  delete from public.login_code_attempts a where a.last_attempt_at < now() - interval '7 days';

  -- Die Zeile bleibt bis zum Ende gesperrt: Gleichzeitige Versuche für dieselbe Nummer laufen nacheinander
  insert into public.login_code_attempts as a (phone) values (p_phone)
  on conflict (phone) do update set phone = excluded.phone
  returning a.* into att;

  if att.locked_until > now() then
    return query select 'locked', null::uuid;
    return;
  end if;

  select e.user_id, e.is_active, e.access_enabled, c.code_hash into emp
  from public.employees e
  join public.login_codes c on c.employee_id = e.id
  where e.phone = p_phone;

  -- Auch ohne Treffer rechnen, damit die Antwortzeit nichts verrät
  matches := extensions.crypt(p_code, coalesce(emp.code_hash, '$2a$10$sArQSSn1vSgAZYMz5lO.2u4WAInfisyoyoi1nKXbUwOZfbd7I9vFW')) = emp.code_hash;

  if matches is not true then
    update public.login_code_attempts a
    set failed = att.failed + 1,
        last_attempt_at = now(),
        locked_until = case when att.failed + 1 >= 5
          then now() + least(interval '15 minutes' * power(2, least(att.failed + 1 - 5, 10)), interval '24 hours') end
    where a.phone = p_phone;
    return query select 'wrong', null::uuid;
    return;
  end if;

  delete from public.login_code_attempts a where a.phone = p_phone;
  if emp.user_id is null or not emp.is_active or not emp.access_enabled then
    return query select 'not_released', null::uuid;
    return;
  end if;
  return query select 'ok', emp.user_id;
end $$;

revoke execute on function public.set_login_code(uuid, text), public.check_login_code(text, text) from public, anon, authenticated;
grant execute on function public.set_login_code(uuid, text), public.check_login_code(text, text) to service_role;
