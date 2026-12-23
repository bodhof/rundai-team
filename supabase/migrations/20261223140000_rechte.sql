-- Neue Supabase-Projekte vergeben keine Tabellenrechte mehr automatisch.
-- Hier werden sie ausdrücklich gesetzt. Was genau erlaubt ist, regeln weiterhin die Zugriffsregeln (RLS).

grant usage on schema public to anon, authenticated, service_role;

-- Server-Funktionen (service_role) dürfen alles
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

-- Angemeldete Personen
grant select on public.departments, public.employees, public.employee_departments, public.push_subscriptions to authenticated;
grant insert, update, delete on public.departments to authenticated;
grant update (language, push_enabled, quiet_hours_enabled, quiet_from, quiet_to, onboarded_at) on public.employees to authenticated;
grant delete on public.push_subscriptions to authenticated;

-- Hilfsfunktionen für die Zugriffsregeln
grant execute on function public.my_employee_id(), public.my_role(), public.is_manager() to authenticated;

-- Nicht angemeldete Besucher bekommen nichts
revoke all on all tables in schema public from anon;
