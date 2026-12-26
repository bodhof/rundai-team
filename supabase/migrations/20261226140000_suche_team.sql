-- Suche: auch Mitarbeitende finden, über Name, Funktion und Abteilung.
-- Baut auf address_book() auf. Was dort verborgen ist (Nummer, E-Mail, „Zuletzt online“), bleibt es auch hier.
create function public.search_people(p_query text, p_limit int default 30)
returns table (
  id uuid, first_name text, last_name text, job_title text, departments text[],
  phone text, email text, last_seen_at timestamptz, on_duty boolean
)
language sql stable security definer set search_path = '' as $$
  with q as materialized (
    select public.search_terms(p_query) as terms
  ), people as (
    select a.*, public.search_fold(a.first_name || ' ' || a.last_name) as name_folded,
      coalesce((select array_agg(d.name order by d.sort_order) from public.departments d where d.id = any (a.department_ids)), '{}') as departments
    from public.address_book() a
  )
  select p.id, p.first_name, p.last_name, p.job_title, p.departments, p.phone, p.email, p.last_seen_at, p.on_duty
  from people p, q
  where public.search_match(
    p.name_folded || ' ' || public.search_fold(concat_ws(' ', p.job_title, array_to_string(p.departments, ' '))), q.terms)
  -- Wer so heißt, steht vor allen aus einer passenden Abteilung
  order by public.search_match(p.name_folded, q.terms) desc, p.first_name, p.last_name
  limit least(p_limit, 200)
$$;
revoke execute on function public.search_people(text, int) from public, anon;
grant execute on function public.search_people(text, int) to authenticated, service_role;
