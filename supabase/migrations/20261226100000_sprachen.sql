-- Tschechisch, Ungarisch und Albanisch als weitere Sprachen
alter table public.employees drop constraint employees_language_check;
alter table public.employees add constraint employees_language_check
  check (language in ('de', 'en', 'cs', 'hu', 'sq', 'ar'));
