import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AREAS, MAX_HITS, MIN_LENGTH, useSearch, type Area, type ChatHit, type CourseHit, type DocHit, type TaskHit } from '../lib/search';
import { highlight } from '../lib/highlight';
import { formatDay, formatListTime } from '../lib/format';
import { attachmentLabel, channelTitle } from '../lib/chat';
import { ChannelAvatar } from './ChannelAvatar';
import { DocBadge } from './DocBadge';
import { CheckCircle, SearchIcon, TrainingIcon } from './Icons';
import { PersonCard } from './PersonCard';
import { Translated } from './Translated';

const NAV_KEY: Record<Area, string> = { people: 'nav.team', chats: 'nav.chat', tasks: 'nav.tasks', courses: 'nav.training', documents: 'nav.knowledge' };
const PER_AREA = 5;
const PAGE = 30;

// Das Suchwort steht in der Adresse, damit „Zurück“ wieder zu den Ergebnissen führt
export function useSearchQuery() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const setQuery = useCallback((q: string) => {
    setParams((p) => {
      if (q) p.set('q', q);
      else p.delete('q');
      return p;
    }, { replace: true });
  }, [setParams]);
  return { query, setQuery };
}

export function SearchBox({ query, onQuery, label, autoFocus }: { query: string; onQuery: (q: string) => void; label: string; autoFocus?: boolean }) {
  const [text, setText] = useState(query);

  // Von außen geändert, z. B. durch „Zurück“
  useEffect(() => setText((t) => (t.trim() === query ? t : query)), [query]);

  // Erst suchen, wenn kurz nicht getippt wurde
  useEffect(() => {
    if (text.trim() === query) return;
    const timer = setTimeout(() => onQuery(text.trim()), 300);
    return () => clearTimeout(timer);
    // query fehlt absichtlich: Nur Tippen löst eine Suche aus
  }, [text, onQuery]);

  return (
    <div className="search" role="search">
      <SearchIcon />
      <input type="search" enterKeyHint="search" dir="auto" autoFocus={autoFocus} value={text} placeholder={label} aria-label={label}
        onChange={(e) => setText(e.target.value)} />
    </div>
  );
}

// Ein Bereich: alle Treffer mit „Mehr anzeigen“. Mehrere Bereiche: je die ersten Treffer unter einer Überschrift.
export function SearchResults({ query, areas, onArea }: { query: string; areas: readonly Area[]; onArea?: (a: Area) => void }) {
  if (query.length < MIN_LENGTH) return <TooShort />;
  return <Results key={query + areas.join()} query={query} areas={areas} onArea={onArea} />;
}

function TooShort() {
  const { t } = useTranslation();
  return <p className="muted center">{t('search.tooShort')}</p>;
}

function Results({ query, areas, onArea }: { query: string; areas: readonly Area[]; onArea?: (a: Area) => void }) {
  const { t } = useTranslation();
  const single = areas.length === 1;
  const [limit, setLimit] = useState(single ? PAGE : PER_AREA);
  const { result, error } = useSearch(query, areas, limit);

  if (error) return <div className="notice error">{t('app.error')}</div>;
  if (!result) return <p className="muted">{t('app.loading')}</p>;

  const { hits, more } = result;
  const found = areas.filter((a) => hits[a]?.length);
  if (!found.length) return <p className="muted center" role="status">{t('search.none')}</p>;

  const rows: Record<Area, () => ReactNode> = {
    people: () => hits.people?.map((h) => <PersonCard key={h.id} p={h} departments={h.departments} />),
    chats: () => hits.chats?.map((h) => <ChatRow key={h.message_id ?? h.channel_id} h={h} query={query} />),
    tasks: () => hits.tasks?.map((h) => <TaskRow key={h.id} h={h} query={query} />),
    courses: () => hits.courses?.map((h) => <CourseRow key={h.id} h={h} query={query} />),
    documents: () => hits.documents?.map((h) => <DocRow key={h.id} h={h} query={query} />),
  };
  return (
    <>
      {found.map((a) => (
        <section key={a}>
          {!single && <h2 className="section-label">{t(NAV_KEY[a])}</h2>}
          <div className={a === 'people' ? 'people-grid' : 'list'}>{rows[a]()}</div>
          {more[a] && !single && onArea && (
            <button className="btn ghost small" onClick={() => onArea(a)}>{t('search.allIn', { area: t(NAV_KEY[a]) })}</button>
          )}
          {more[a] && single && limit < MAX_HITS && (
            <button className="btn ghost small" onClick={() => setLimit(Math.min(limit + PAGE, MAX_HITS))}>{t('search.more')}</button>
          )}
        </section>
      ))}
    </>
  );
}

export function AreaChips({ area, onArea }: { area: Area | null; onArea: (a: Area | null) => void }) {
  const { t } = useTranslation();
  return (
    <div className="filter-chips">
      {[null, ...AREAS].map((a) => (
        <button key={a ?? 'all'} className={`chip button ${area === a ? 'on' : ''}`} aria-pressed={area === a} onClick={() => onArea(a)}>
          {a ? t(NAV_KEY[a]) : t('search.everything')}
        </button>
      ))}
    </div>
  );
}

function Marked({ text, query }: { text: string; query: string }) {
  return <bdi>{highlight(text, query).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text))}</bdi>;
}

function HitLink({ to, children }: { to: string; children: ReactNode }) {
  const { pathname, search } = useLocation();
  return <Link to={to} state={{ back: pathname + search }} className="list-item">{children}</Link>;
}

function ChatRow({ h, query }: { h: ChatHit; query: string }) {
  const { t } = useTranslation();
  const title = channelTitle({ name: h.channel_name, kind: h.kind }, t);
  // Bei Fotos und Dateien ohne Text der Dateiname
  const text = h.snippet ?? h.attachment_name ?? attachmentLabel(h.attachment_type, t);
  return (
    <HitLink to={`/chat/${h.channel_id}${h.message_id ? `?nachricht=${h.message_id}` : ''}`}>
      <ChannelAvatar kind={h.kind} name={h.channel_name} otherEmployeeId={h.other_employee_id} />
      <div className="grow">
        <div className="row-between">
          <span className="title ellipsis">{h.message_id ? <bdi>{title}</bdi> : <Marked text={title} query={query} />}</span>
          {h.created_at && <span className="small muted">{formatListTime(h.created_at)}</span>}
        </div>
        {h.message_id && (
          <div className="small muted clamp"><bdi>{h.sender ?? t('chat.formerColleague')}</bdi>: <Marked text={text} query={query} /></div>
        )}
      </div>
    </HitLink>
  );
}

function TaskRow({ h, query }: { h: TaskHit; query: string }) {
  const { t } = useTranslation();
  // Die automatisch angelegte persönliche Liste heißt in jeder Sprache passend
  const list = h.list_name === 'Aufgaben' ? t('nav.tasks') : h.list_name;
  const when = h.completed_at ? `${t('tasks.completed')} ${formatDay(h.completed_at)}` : h.due_date && `📅 ${formatDay(h.due_date)}`;
  return (
    // Eine zugewiesene Aufgabe kann in einer Liste liegen, die man selbst nicht sieht
    <HitLink to={`/aufgaben/${h.list_id ?? 'zugewiesen'}?task=${h.id}`}>
      <CheckCircle done={!!h.completed_at} />
      <div className="grow">
        <Translated text={h.title} lang={h.lang} as="div" className="title" inList />
        {h.snippet && <div className="small muted clamp"><Marked text={h.snippet} query={query} /></div>}
        <div className="small muted">{[list, when].filter(Boolean).join(' · ')}</div>
      </div>
    </HitLink>
  );
}

function CourseRow({ h, query }: { h: CourseHit; query: string }) {
  return (
    <HitLink to={`/schulungen/${h.id}${h.lesson_id ? `?lektion=${h.lesson_id}` : ''}`}>
      <span className="smart-icon list"><TrainingIcon /></span>
      <div className="grow">
        <Translated text={h.title} lang={h.lang} as="div" className="title" inList />
        {h.snippet && <div className="small muted clamp"><Marked text={h.snippet} query={query} /></div>}
      </div>
    </HitLink>
  );
}

function DocRow({ h, query }: { h: DocHit; query: string }) {
  return (
    <HitLink to={`/wissen/${h.id}`}>
      <DocBadge kind={h.kind} />
      <div className="grow">
        <Translated text={h.title} lang={h.lang} as="div" className="title" inList />
        <div className="small muted clamp">{h.snippet ? <Marked text={h.snippet} query={query} /> : <bdi>{h.folder_name}</bdi>}</div>
      </div>
    </HitLink>
  );
}
