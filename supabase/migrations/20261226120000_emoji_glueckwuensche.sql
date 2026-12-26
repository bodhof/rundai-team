-- Mit einem Tipp gratulieren: Emojis an Geburtstagen und Dienstjubiläen.
-- Auswahl je Anlass: CELEBRATION_EMOJIS in src/lib/feed.ts

create table public.celebration_reactions (
  employee_id uuid not null references public.employees (id) on delete cascade, -- wer gefeiert wird
  kind text not null check (kind in ('birthday', 'anniversary')),
  day date not null,
  author_id uuid not null references public.employees (id) on delete cascade,
  emoji text not null check (emoji in ('🎉', '🎂', '⭐', '💐', '👏', '❤️')),
  created_at timestamptz not null default now(),
  primary key (employee_id, kind, day, author_id, emoji)
);

alter table public.celebration_reactions enable row level security;
-- Gelesen wird über upcoming_celebrations; direkt sichtbar sind nur die eigenen
create policy reactions_read on public.celebration_reactions for select to authenticated
  using (author_id = public.my_employee_id());
create policy reactions_insert on public.celebration_reactions for insert to authenticated
  with check (author_id = public.my_employee_id() and employee_id <> author_id
    and public.is_celebrating(employee_id, kind, day));
create policy reactions_delete on public.celebration_reactions for delete to authenticated
  using (author_id = public.my_employee_id());

grant select, insert, delete on public.celebration_reactions to authenticated;
grant select, insert, update, delete on public.celebration_reactions to service_role;

-- Neu: Die gefeierte Person sieht den eigenen Eintrag noch 7 Tage nach dem Tag, wenn ihr jemand gratuliert hat.
-- Für alle anderen endet er mit dem Tag, danach kann auch niemand mehr gratulieren.
-- Neu: reactions = [{ "emoji": "🎉", "names": ["…"], "mine": true }]
drop function public.upcoming_celebrations(int);
create function public.upcoming_celebrations(p_days int default 3)
returns table (employee_id uuid, name text, kind text, day date, years int, wishes int, reactions jsonb)
language sql stable security definer set search_path = '' as $$
  with base as (
    select e.*, t.today, case when e.id = public.my_employee_id() then t.today - 7 else t.today end as since
    from public.employees e, (select public.today_local() as today) t
    where e.is_active
  )
  select x.*,
    (select count(*)::int from public.celebration_wishes w
     where w.employee_id = x.employee_id and w.kind = x.kind and w.day = x.day),
    (select coalesce(jsonb_agg(jsonb_build_object('emoji', g.emoji, 'names', g.names, 'mine', g.mine)), '[]')
     from (
       select r.emoji, jsonb_agg(trim(a.first_name || ' ' || a.last_name) order by r.created_at) as names,
              bool_or(r.author_id = public.my_employee_id()) as mine
       from public.celebration_reactions r
       join public.employees a on a.id = r.author_id
       where r.employee_id = x.employee_id and r.kind = x.kind and r.day = x.day
       group by r.emoji
     ) g)
  from (
    select b.id, trim(b.first_name || ' ' || b.last_name), 'birthday'::text,
           public.next_anniversary(b.birthday, b.since), null::int
    from base b
    where b.birthday is not null and b.birthday_visible
    union all
    select b.id, trim(b.first_name || ' ' || b.last_name), 'anniversary'::text,
           public.next_anniversary(b.hire_date, b.since),
           extract(year from public.next_anniversary(b.hire_date, b.since))::int - extract(year from b.hire_date)::int
    from base b
    where b.hire_date is not null and b.hire_date < b.today
  ) x (employee_id, name, kind, day, years)
  where public.my_employee_id() is not null
    and x.day <= public.today_local() + p_days
    and (x.kind = 'birthday' or x.years > 0)
    and (x.day >= public.today_local()
      or exists (select 1 from public.celebration_wishes w
                 where w.employee_id = x.employee_id and w.kind = x.kind and w.day = x.day)
      or exists (select 1 from public.celebration_reactions r
                 where r.employee_id = x.employee_id and r.kind = x.kind and r.day = x.day))
  order by x.day, x.name
$$;
revoke execute on function public.upcoming_celebrations(int) from public, anon;
grant execute on function public.upcoming_celebrations(int) to authenticated, service_role;
