-- Zugang erst nach Freigabe: Neue (z. B. importierte) Mitarbeitende können sich erst anmelden,
-- wenn die Inhaberin den Zugang freischaltet. Bis dahin ist ihr Login gesperrt.
alter table public.employees add column access_enabled boolean not null default false;
update public.employees set access_enabled = true;
