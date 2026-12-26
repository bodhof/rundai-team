import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { loadTasks, SMART, type SmartKey, type Task, type TaskData, type TaskList } from '../../lib/tasks';
import { formatDay, formatLongDate, isOverdue, todayISO } from '../../lib/format';
import { CalendarIcon, CheckCircle, ListIcon, PeopleIcon, RepeatIcon, StarIcon, SunIcon, UserIcon, BackIcon } from '../../components/Icons';
import { Translated } from '../../components/Translated';
import { SearchBox, SearchResults, useSearchQuery } from '../../components/Search';
import { Sheet } from '../../components/Sheet';
import { TaskDetail } from './TaskDetail';
import { ListForm } from './ListForm';
import { useWide } from '../../lib/useWide';
import { loadColleagues, fullName, type Colleague } from '../../components/ColleaguePicker';

const SMART_ICON: Record<SmartKey, JSX.Element> = {
  heute: <SunIcon />, wichtig: <StarIcon />, geplant: <CalendarIcon />, zugewiesen: <UserIcon />,
};

export function Tasks() {
  const { key } = useParams<{ key?: string }>();
  const [search, setSearch] = useSearchParams();
  const { query, setQuery } = useSearchQuery();
  const { state } = useLocation();
  const { t } = useTranslation();
  const nav = useNavigate();
  const wide = useWide();
  const { employee, isManager } = useAuth();
  const [data, setData] = useState<TaskData | null>(null);
  const [error, setError] = useState(false);
  const linkedTask = search.get('task');
  const linked = useRef(linkedTask);
  const [openTask, setOpenTask] = useState<string | null>(linkedTask);
  const [listForm, setListForm] = useState<TaskList | 'new' | null>(null);
  const [colleagues, setColleagues] = useState<Colleague[]>([]);

  const reload = useCallback(async () => {
    if (!employee) return;
    try {
      setData(await loadTasks(employee.id, linked.current));
      setError(false);
    } catch {
      setError(true);
    }
  }, [employee]);

  useEffect(() => {
    reload();
    loadColleagues().then(setColleagues);
    const ch = supabase
      .channel('tasks')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, () => setTimeout(reload, 200))
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [reload]);

  // Aufgabe aus einem Link öffnen (Suche oder Benachrichtigung)
  useEffect(() => {
    if (!linkedTask) {
      // Mit der Zurück-Taste verlassen
      if (linked.current) setOpenTask(null);
      linked.current = null;
      return;
    }
    setOpenTask(linkedTask);
    if (linked.current === linkedTask) return;
    linked.current = linkedTask;
    reload();
  }, [linkedTask, reload]);

  function closeTask() {
    setOpenTask(null);
    if (!linkedTask) return;
    // Aus der Suche geöffnet: zurück zu den Ergebnissen
    if ((state as { back?: string } | null)?.back) return nav(-1);
    setSearch((p) => {
      p.delete('task');
      return p;
    }, { replace: true });
  }

  const names = useMemo(() => new Map(colleagues.map((c) => [c.id, fullName(c)])), [colleagues]);
  const active = key ?? (wide ? 'heute' : undefined);
  // Während der Suche ist keine Liste ausgewählt
  const selected = query ? undefined : active;

  if (error && !data) return <div className="notice error">{t('app.error')}</div>;
  if (!data || !employee) return <p className="muted">{t('app.loading')}</p>;

  const today = todayISO();
  const open = data.tasks.filter((x) => !x.completed_at);
  const counts: Record<SmartKey, number> = {
    heute: open.filter((x) => data.myDay.has(x.id) || x.due_date === today).length,
    wichtig: open.filter((x) => x.important).length,
    geplant: open.filter((x) => x.due_date).length,
    zugewiesen: open.filter((x) => x.assigned_to === employee.id).length,
  };
  const personal = data.lists.filter((l) => l.owner_id === employee.id);
  const shared = data.lists.filter((l) => l.owner_id === null);

  const nav_ = (
    <div className="tasks-nav">
      <div className="list">
        {SMART.map((s) => (
          <Link key={s} to={`/aufgaben/${s}`} className={`list-item ${selected === s ? 'selected' : ''}`}>
            <span className={`smart-icon ${s}`}>{SMART_ICON[s]}</span>
            <span className="grow title">{t(`tasks.smart.${s}`)}</span>
            {counts[s] > 0 && <span className="small muted">{counts[s]}</span>}
          </Link>
        ))}
      </div>
      <h3 className="section-label">{t('tasks.myLists')}</h3>
      <div className="list">
        {personal.map((l) => <ListLink key={l.id} l={l} active={selected === l.id} count={open.filter((x) => x.list_id === l.id).length} />)}
      </div>
      {shared.length > 0 && <h3 className="section-label">{t('tasks.sharedLists')}</h3>}
      {shared.length > 0 && (
        <div className="list">
          {shared.map((l) => <ListLink key={l.id} l={l} active={selected === l.id} count={open.filter((x) => x.list_id === l.id).length} shared />)}
        </div>
      )}
      <button className="btn ghost" onClick={() => setListForm('new')}>+ {t('tasks.newList')}</button>
    </div>
  );

  const searchBox = <SearchBox query={query} onQuery={setQuery} label={t('search.inTasks')} />;
  const results = query ? <SearchResults query={query} areas={['tasks']} /> : null;

  const content = active ? (
    <TaskListView
      key={active}
      listKey={active}
      data={data}
      me={employee.id}
      myLang={employee.language}
      names={names}
      isManager={isManager}
      onOpen={setOpenTask}
      onChange={reload}
      onEditList={(l) => setListForm(l)}
      onBack={() => nav('/aufgaben')}
      showBack={!wide}
    />
  ) : null;

  const current = openTask ? data.tasks.find((x) => x.id === openTask) : undefined;

  return (
    <>
      {wide ? (
        <div className="split">
          <aside>
            <h1>{t('nav.tasks')}</h1>
            {searchBox}
            {nav_}
          </aside>
          <section>{results ?? content}</section>
        </div>
      ) : active ? content : (
        <>
          <h1>{t('nav.tasks')}</h1>
          {searchBox}
          {results ?? nav_}
        </>
      )}

      <Sheet open={!!current} onClose={closeTask}>
        {current && (
          <TaskDetail
            task={current}
            list={data.lists.find((l) => l.id === current.list_id)}
            lists={data.lists}
            inMyDay={data.myDay.has(current.id)}
            names={names}
            onChange={reload}
            onClose={closeTask}
          />
        )}
      </Sheet>
      <Sheet open={listForm !== null} onClose={() => setListForm(null)}>
        {listForm !== null && (
          <ListForm
            list={listForm === 'new' ? null : listForm}
            canShare={isManager}
            onDone={(id) => {
              setListForm(null);
              reload();
              if (id) nav(`/aufgaben/${id}`);
              else if (listForm !== 'new' && active === listForm.id) nav('/aufgaben');
            }}
            onCancel={() => setListForm(null)}
          />
        )}
      </Sheet>
    </>
  );
}

// Die automatisch angelegte persönliche Liste heißt in jeder Sprache passend
export function listName(l: TaskList, t: (k: string) => string) {
  return l.owner_id && l.name === 'Aufgaben' ? t('nav.tasks') : l.name;
}

function ListLink({ l, active, count, shared }: { l: TaskList; active: boolean; count: number; shared?: boolean }) {
  const { t } = useTranslation();
  return (
    <Link to={`/aufgaben/${l.id}`} className={`list-item ${active ? 'selected' : ''}`}>
      <span className="smart-icon list">{shared ? <PeopleIcon /> : <ListIcon />}</span>
      <span className="grow title ellipsis">{listName(l, t)}</span>
      {count > 0 && <span className="small muted">{count}</span>}
    </Link>
  );
}

function TaskListView({ listKey, data, me, myLang, names, isManager, onOpen, onChange, onEditList, onBack, showBack }: {
  listKey: string; data: TaskData; me: string; myLang: string; names: Map<string, string>; isManager: boolean;
  onOpen: (id: string) => void; onChange: () => void; onEditList: (l: TaskList) => void; onBack: () => void; showBack: boolean;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const today = todayISO();
  const smart = (SMART as readonly string[]).includes(listKey) ? (listKey as SmartKey) : null;
  const list = smart ? null : data.lists.find((l) => l.id === listKey);
  const defaultList = data.lists.find((l) => l.owner_id === me);

  const filter = (x: Task) => {
    switch (smart) {
      case 'heute': return data.myDay.has(x.id) || x.due_date === today;
      case 'wichtig': return x.important;
      case 'geplant': return !!x.due_date;
      case 'zugewiesen': return x.assigned_to === me;
      default: return x.list_id === listKey;
    }
  };
  const items = data.tasks.filter(filter);
  let open = items.filter((x) => !x.completed_at);
  if (smart === 'geplant') open = [...open].sort((a, b) => (a.due_date ?? '').localeCompare(b.due_date ?? ''));
  else open = [...open].sort((a, b) => Number(b.important) - Number(a.important));
  const done = items.filter((x) => x.completed_at).sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));

  if (!smart && !list) return <div className="notice info">{t('tasks.listGone')}</div>;

  async function add(e: FormEvent) {
    e.preventDefault();
    const text = title.trim();
    const target = list ?? defaultList;
    if (!text || !target) return;
    setTitle('');
    const { data: row, error } = await supabase
      .from('tasks')
      .insert({
        list_id: target.id, title: text, lang: myLang, created_by: me,
        important: smart === 'wichtig',
        due_date: smart === 'geplant' ? today : null,
      })
      .select('id')
      .single();
    if (error || !row) return setError(t('app.error'));
    if (smart === 'heute') await supabase.from('task_my_day').insert({ task_id: row.id, employee_id: me, day: today });
    onChange();
  }

  async function toggle(x: Task) {
    setError(null);
    if (!x.completed_at && x.requires_photo && !x.proof_path) {
      onOpen(x.id);
      return;
    }
    const { error } = await supabase.rpc('complete_task', { p_task: x.id, p_done: !x.completed_at });
    if (error) setError(error.message.includes('photo_required') ? t('tasks.photoRequired') : t('app.error'));
    onChange();
  }

  async function star(x: Task) {
    await supabase.from('tasks').update({ important: !x.important }).eq('id', x.id);
    onChange();
  }

  const heading = smart ? t(`tasks.smart.${smart}`) : listName(list!, t);
  const canEditList = list && (list.owner_id === me || (list.owner_id === null && isManager));

  return (
    <>
      <div className="page-head">
        {showBack && <button className="icon-btn" onClick={onBack} aria-label={t('app.back')}><BackIcon /></button>}
        <div className="grow">
          <h1 style={{ marginBottom: 0 }}>{heading}</h1>
          {smart === 'heute' && <div className="small muted">{formatLongDate(today)}</div>}
        </div>
        {canEditList && <button className="btn ghost small" onClick={() => onEditList(list!)}>{t('tasks.editList')}</button>}
      </div>
      {error && <div className="notice error">{error}</div>}
      {smart !== 'zugewiesen' && (
        <form onSubmit={add} className="add-task">
          <span className="plus">+</span>
          <input type="text" placeholder={t('tasks.addTask')} value={title} onChange={(e) => setTitle(e.target.value)} />
        </form>
      )}
      {open.length === 0 && done.length === 0 && (
        <div className="card empty"><p className="muted">{smart === 'heute' ? t('tasks.emptyToday') : t('tasks.empty')}</p></div>
      )}
      {open.length > 0 && (
        <div className="list">
          {open.map((x) => (
            <TaskRow key={x.id} x={x} me={me} names={names} listName={smart ? (() => { const l = data.lists.find((y) => y.id === x.list_id); return l ? listName(l, t) : undefined; })() : undefined}
              inMyDay={data.myDay.has(x.id)} onToggle={() => toggle(x)} onStar={() => star(x)} onOpen={() => onOpen(x.id)} />
          ))}
        </div>
      )}
      {done.length > 0 && (
        <>
          <button className="btn ghost small" onClick={() => setShowDone(!showDone)}>
            {showDone ? '▾' : '▸'} {t('tasks.completed')} ({done.length})
          </button>
          {showDone && (
            <div className="list">
              {done.map((x) => (
                <TaskRow key={x.id} x={x} me={me} names={names} inMyDay={false} onToggle={() => toggle(x)} onStar={() => star(x)} onOpen={() => onOpen(x.id)} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

function TaskRow({ x, me, names, listName, inMyDay, onToggle, onStar, onOpen }: {
  x: Task; me: string; names: Map<string, string>; listName?: string; inMyDay: boolean;
  onToggle: () => void; onStar: () => void; onOpen: () => void;
}) {
  const { t } = useTranslation();
  const steps = x.task_steps;
  const meta: JSX.Element[] = [];
  if (inMyDay) meta.push(<span key="d">☀ {t('tasks.smart.heute')}</span>);
  if (listName) meta.push(<span key="l">{listName}</span>);
  if (steps.length) meta.push(<span key="s">{steps.filter((s) => s.done).length}/{steps.length}</span>);
  if (x.due_date) meta.push(<span key="due" className={!x.completed_at && isOverdue(x.due_date) ? 'overdue' : ''}>📅 {formatDay(x.due_date)}</span>);
  if (x.recurrence) meta.push(<span key="r" className="inline-icon"><RepeatIcon /></span>);
  if (x.requires_photo) meta.push(<span key="p">📷</span>);
  if (x.assigned_to) meta.push(<span key="a">👤 {x.assigned_to === me ? t('tasks.me') : names.get(x.assigned_to) ?? ''}</span>);
  if (x.notes) meta.push(<span key="n">📝</span>);
  const files = x.task_attachments?.[0]?.count ?? 0;
  if (files) meta.push(<span key="f">📎 {files}</span>);
  return (
    <div className={`list-item task-row ${x.completed_at ? 'done' : ''}`}>
      <button className="check-btn" onClick={onToggle} aria-label={t('tasks.complete')}><CheckCircle done={!!x.completed_at} /></button>
      <button className="grow task-main" onClick={onOpen}>
        <Translated text={x.title} lang={x.lang} className="title" inList />
        {meta.length > 0 && <div className="task-meta small muted">{meta}</div>}
      </button>
      <button className={`star-btn ${x.important ? 'on' : ''}`} onClick={onStar} aria-label={t('tasks.important')}><StarIcon filled={x.important} /></button>
    </div>
  );
}
