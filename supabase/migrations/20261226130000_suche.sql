-- Suche in Chats, Aufgaben, Schulungen und Wissensdatenbank.
--
-- Die vier Suchfunktionen laufen mit erhöhten Rechten, damit die Zugriffsregeln nicht für jede einzelne
-- Nachricht neu geprüft werden. Sie legen deshalb selbst zuerst fest, welche Chats, Listen, Schulungen und
-- Ordner die suchende Person sehen darf, und suchen nur darin.
-- Gefunden wird auch die Übersetzung in die eigene Sprache, sofern der Text schon einmal übersetzt wurde.

-- ============================================================================
-- Hilfsfunktionen
-- ============================================================================

-- Vereinfacht Text für den Vergleich: klein geschrieben, ohne Akzente ("Küche" = "kuche").
-- Die Länge bleibt gleich, damit Fundstellen auch im ursprünglichen Text stimmen.
create function public.search_fold(p_text text) returns text
language sql immutable parallel safe as $$
  select translate(lower(normalize(p_text)),
    'áàâäãåāăąčćçďéèêëěēęíìîïīľĺňńñóòôöõőōŕřšśșťțúùûüůűūýÿžźżأإآةى',
    'aaaaaaaaacccdeeeeeeeiiiiillnnnooooooorrsssttuuuuuuuyyzzzاااهي')
$$;

-- Die einzelnen Suchwörter, höchstens acht. Ohne Suchwort: null
create function public.search_terms(p_query text) returns text[]
language sql immutable parallel safe as $$
  select array_agg(replace(w, 'ß', 'ss')) from (
    select w from regexp_split_to_table(public.search_fold(p_query), '\s+') w where w <> '' limit 8) x
$$;

-- Stelle des Suchworts in einem bereits vereinfachten Text, 0 wenn es fehlt. "strasse" findet auch "Straße".
create function public.search_pos(p_folded text, p_term text) returns int
language sql immutable parallel safe as $$
  select case
    when strpos(p_folded, p_term) > 0 then strpos(p_folded, p_term)
    when strpos(p_term, 'ss') > 0 then strpos(p_folded, replace(p_term, 'ss', 'ß'))
    else 0 end
$$;

-- Kommen alle Suchwörter in einem bereits vereinfachten Text vor?
create function public.search_match(p_folded text, p_terms text[]) returns boolean
language plpgsql immutable parallel safe set search_path = '' as $$
declare
  term text;
begin
  if p_folded is null or p_folded = '' or p_terms is null then return false; end if;
  foreach term in array p_terms loop
    if public.search_pos(p_folded, term) = 0 then return false; end if;
  end loop;
  return true;
end $$;

-- Ausschnitt um die erste Fundstelle, null wenn keines der Suchwörter vorkommt
create function public.search_snippet(p_text text, p_terms text[]) returns text
language plpgsql immutable parallel safe set search_path = '' as $$
declare
  source text := normalize(p_text);
  folded text := public.search_fold(p_text);
  hit int;
  part text;
begin
  select min(pos) into hit from (select public.search_pos(folded, t) as pos from unnest(p_terms) t) x where pos > 0;
  if hit is null then return null; end if;
  -- Ein angeschnittenes Wort am Anfang fällt weg
  part := case when hit > 41 then '… ' || regexp_replace(substr(source, hit - 40, 40), '^\S*\s+', '')
    else substr(source, 1, hit - 1) end
    || substr(source, hit, 120)
    || case when length(source) >= hit + 120 then ' …' else '' end;
  return trim(regexp_replace(part, '\s+', ' ', 'g'));
end $$;

-- Schlüssel eines Textes in translation_cache, wie in der Server-Funktion "translate"
create function public.translation_hash(p_text text) returns text
language sql immutable parallel safe as $$
  select encode(sha256(convert_to(p_text, 'UTF8')), 'hex')
$$;

-- Vereinfachter Text fertig gespeichert, weil das Umwandeln bei vielen Nachrichten und langen Dokumenten
-- sonst jede Suche um Sekunden verzögert
alter table public.messages add column search_folded text generated always as (
  public.search_fold(body || case when attachment_type = 'file' then ' ' || coalesce(attachment_name, '') else '' end)) stored;
alter table public.kb_documents add column search_folded text generated always as (
  public.search_fold(title || ' ' || description || ' ' || file_name || ' ' || search_text)) stored;
alter table public.translation_cache add column search_folded text generated always as (public.search_fold(text)) stored;

-- ============================================================================
-- Chats: zuerst passende Chat-Namen, dann Nachrichten, die neuesten oben
-- ============================================================================

create function public.search_chats(p_query text, p_limit int default 30)
returns table (
  channel_id uuid, kind public.channel_kind, channel_name text, other_employee_id uuid,
  message_id uuid, sender text, snippet text, attachment_type text, attachment_name text, created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  with q as materialized (
    select public.search_terms(p_query) as terms, public.my_language() as lang
  ), mine as materialized (
    select c.id, c.kind, c.name, c.other_employee_id from public.my_channels() c
  ), hits as (
    select m.*, tr.text as translated, public.search_match(tr.search_folded, q.terms) as in_translation
    from q
    cross join mine
    join public.messages m on m.channel_id = mine.id and m.deleted_at is null
    left join public.translation_cache tr on tr.target = q.lang and tr.hash = public.translation_hash(m.body)
    where public.search_match(m.search_folded, q.terms) or public.search_match(tr.search_folded, q.terms)
    order by m.created_at desc
    limit least(p_limit, 200)
  )
  select * from (
    select mine.id, mine.kind, mine.name, mine.other_employee_id,
      null::uuid, null::text, null::text, null::text, null::text, null::timestamptz
    from mine, q where public.search_match(public.search_fold(mine.name), q.terms)
    union all
    select mine.id, mine.kind, mine.name, mine.other_employee_id,
      h.id, e.first_name,
      coalesce(
        case when h.in_translation then public.search_snippet(h.translated, q.terms) end,
        public.search_snippet(h.body, q.terms), nullif(left(h.body, 120), '')),
      h.attachment_type, h.attachment_name, h.created_at
    from hits h
    cross join q
    join mine on mine.id = h.channel_id
    left join public.employees e on e.id = h.sender_id
  ) r (channel_id, kind, channel_name, other_employee_id, message_id, sender, snippet, attachment_type, attachment_name, created_at)
  order by r.message_id is not null, r.created_at desc, r.channel_name
  limit least(p_limit, 200)
$$;

-- ============================================================================
-- Aufgaben: Titel, Notiz und Schritte. Offene zuerst.
-- ============================================================================

create function public.search_tasks(p_query text, p_limit int default 30)
returns table (id uuid, list_id uuid, list_name text, title text, lang text, snippet text, due_date date, completed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with q as materialized (
    select public.search_terms(p_query) as terms, public.my_language() as lang, public.my_employee_id() as me
  ), lists as materialized (
    select l.id, l.name from public.task_lists l where public.can_access_list(l.id)
  ), hits as (
    select t.id, lists.id as list_id, lists.name as list_name, t.title, t.lang, t.due_date, t.completed_at, t.created_at,
      concat_ws(' · ', nullif(t.notes, ''), s.original) as more,
      concat_ws(' · ', nullif(coalesce(tn.text, t.notes), ''), s.translated) as more_translated,
      -- Eine wiederkehrende Aufgabe wird bei jedem Abhaken neu angelegt, davon zählt nur die zuletzt erledigte
      row_number() over (partition by t.list_id, t.title, t.completed_at is null order by t.completed_at desc) as repetition
    from q
    cross join public.tasks t
    left join lists on lists.id = t.list_id
    left join public.translation_cache tt on tt.target = q.lang and tt.hash = public.translation_hash(t.title)
    left join public.translation_cache tn on t.notes <> '' and tn.target = q.lang and tn.hash = public.translation_hash(t.notes)
    left join lateral (
      select string_agg(st.title, ' · ' order by st.position) as original,
        string_agg(coalesce(ts.text, st.title), ' · ' order by st.position) as translated
      from public.task_steps st
      left join public.translation_cache ts on ts.target = q.lang and ts.hash = public.translation_hash(st.title)
      where st.task_id = t.id
    ) s on true
    where (lists.id is not null or t.assigned_to = q.me)
      and (public.search_match(public.search_fold(concat_ws(' ', t.title, t.notes, s.original)), q.terms)
        or public.search_match(public.search_fold(concat_ws(' ', coalesce(tt.text, t.title), coalesce(tn.text, t.notes), s.translated)), q.terms))
  )
  select h.id, h.list_id, h.list_name, h.title, h.lang,
    coalesce(public.search_snippet(h.more_translated, q.terms), public.search_snippet(h.more, q.terms)),
    h.due_date, h.completed_at
  from hits h, q
  where h.completed_at is null or h.repetition = 1
  order by h.completed_at is not null, h.completed_at desc, h.due_date nulls last, h.created_at desc
  limit least(p_limit, 200)
$$;

-- ============================================================================
-- Schulungen: Titel, Beschreibung und Lektionen. Eine Zeile je Schulung, mit der ersten passenden Lektion.
-- ============================================================================

create function public.search_courses(p_query text, p_limit int default 30)
returns table (id uuid, title text, lang text, lesson_id uuid, snippet text)
language sql stable security definer set search_path = '' as $$
  with q as materialized (
    select public.search_terms(p_query) as terms, public.my_language() as lang
  ), mine as materialized (
    select c.id, c.title, c.description, c.lang, coalesce(tt.text, c.title) as title_translated,
      coalesce(td.text, c.description) as description_translated
    from q
    cross join public.courses c
    left join public.translation_cache tt on tt.target = q.lang and tt.hash = public.translation_hash(c.title)
    left join public.translation_cache td on c.description <> '' and td.target = q.lang and td.hash = public.translation_hash(c.description)
    where c.published and public.can_view_course(c.id)
  ), parts as (
    -- Die Schulung selbst
    select m.id as course_id, null::uuid as lesson_id, -1 as position,
      m.title || ' ' || m.description as original, m.title_translated || ' ' || m.description_translated as translated,
      m.description as text, m.description_translated as text_translated
    from mine m
    union all
    -- Ihre Lektionen. Der Titel der Schulung zählt mit, damit "Brandschutz Löscher" die richtige Lektion findet.
    select m.id, l.id, l.position,
      concat_ws(' ', m.title, l.title, l.body, l.media_name),
      concat_ws(' ', m.title_translated, coalesce(lt.text, l.title), coalesce(lb.text, l.body), l.media_name),
      concat_ws(' · ', nullif(l.title, ''), nullif(l.body, ''), l.media_name),
      concat_ws(' · ', nullif(coalesce(lt.text, l.title), ''), nullif(coalesce(lb.text, l.body), ''), l.media_name)
    from q
    cross join mine m
    join public.course_lessons l on l.course_id = m.id
    left join public.translation_cache lt on l.title <> '' and lt.target = q.lang and lt.hash = public.translation_hash(l.title)
    left join public.translation_cache lb on l.body <> '' and lb.target = q.lang and lb.hash = public.translation_hash(l.body)
  ), hits as (
    select distinct on (p.course_id) p.*
    from parts p, q
    where public.search_match(public.search_fold(p.original), q.terms) or public.search_match(public.search_fold(p.translated), q.terms)
    order by p.course_id, p.position
  )
  select m.id, m.title, m.lang, h.lesson_id,
    coalesce(public.search_snippet(h.text_translated, q.terms), public.search_snippet(h.text, q.terms))
  from hits h
  join mine m on m.id = h.course_id
  cross join q
  order by h.lesson_id is not null, m.title
  limit least(p_limit, 200)
$$;

-- ============================================================================
-- Wissensdatenbank: Titel, Beschreibung, Dateiname und Inhalt. Treffer im Titel zuerst.
-- Ersetzt kb_search. Die alte Funktion bleibt vorerst für Handys, die noch die vorige App-Version geladen haben.
-- ============================================================================

create function public.search_documents(p_query text, p_limit int default 30)
returns table (id uuid, title text, lang text, kind text, folder_name text, snippet text)
language sql stable security definer set search_path = '' as $$
  with q as materialized (
    select public.search_terms(p_query) as terms, public.my_language() as lang
  ), folders as materialized (
    select f.id, f.name from public.kb_folders f where public.can_view_kb_folder(f.id)
  ), hits as (
    select d.id, d.title, d.lang, d.kind, f.name as folder_name, d.search_text, d.description,
      td.text as description_translated,
      public.search_match(public.search_fold(d.title), q.terms) or public.search_match(tt.search_folded, q.terms) as in_title
    from q
    cross join folders f
    join public.kb_documents d on d.folder_id = f.id
    left join public.translation_cache tt on tt.target = q.lang and tt.hash = public.translation_hash(d.title)
    left join public.translation_cache td on d.description <> '' and td.target = q.lang and td.hash = public.translation_hash(d.description)
    where public.search_match(d.search_folded, q.terms)
       or public.search_match(concat_ws(' ', tt.search_folded, td.search_folded), q.terms)
    order by in_title desc, d.title
    limit least(p_limit, 200)
  )
  select h.id, h.title, h.lang, h.kind, h.folder_name,
    coalesce(public.search_snippet(h.search_text, q.terms), public.search_snippet(h.description_translated, q.terms),
      public.search_snippet(h.description, q.terms))
  from hits h, q
  order by h.in_title desc, h.title
$$;

-- ============================================================================
-- Rechte
-- ============================================================================

do $$
declare
  f text;
begin
  -- Nur innerhalb der Suchfunktionen gebraucht
  foreach f in array array[
    'public.search_terms(text)', 'public.search_pos(text, text)',
    'public.search_match(text, text[])', 'public.search_snippet(text, text[])', 'public.translation_hash(text)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
  foreach f in array array[
    -- search_fold füllt auch die Spalten search_folded, dafür brauchen Schreibende das Recht
    'public.search_fold(text)', 'public.search_chats(text, int)', 'public.search_tasks(text, int)',
    'public.search_courses(text, int)', 'public.search_documents(text, int)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;
