import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import type { MyCourse } from '../../lib/training';
import { formatDay } from '../../lib/format';
import { Translated } from '../../components/Translated';
import { SearchBox, SearchResults, useSearchQuery } from '../../components/Search';
import { TrainingIcon } from '../../components/Icons';

export function TrainingList() {
  const { t } = useTranslation();
  const { query, setQuery } = useSearchQuery();
  const [rows, setRows] = useState<MyCourse[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    supabase.rpc('my_courses').then(({ data, error }) => (error ? setError(true) : setRows(data as MyCourse[])));
  }, []);

  if (error) return <div className="notice error">{t('app.error')}</div>;
  if (!rows) return <p className="muted">{t('app.loading')}</p>;

  return (
    <>
      <h1>{t('nav.training')}</h1>
      {(query || rows.length > 0) && <SearchBox query={query} onQuery={setQuery} label={t('search.inCourses')} />}
      {query ? <SearchResults query={query} areas={['courses']} /> : <Courses rows={rows} />}
    </>
  );
}

function Courses({ rows }: { rows: MyCourse[] }) {
  const { t } = useTranslation();
  const open = rows.filter((r) => r.status !== 'done');
  const done = rows.filter((r) => r.status === 'done');
  return (
    <>
      {rows.length === 0 && (
        <div className="card empty">
          <TrainingIcon />
          <p className="muted">{t('training.none')}</p>
        </div>
      )}
      {open.length > 0 && <h3 className="section-label">{t('training.open')}</h3>}
      {open.map((c) => <CourseCard key={c.id} c={c} />)}
      {done.length > 0 && <h3 className="section-label">{t('training.done')}</h3>}
      {done.map((c) => <CourseCard key={c.id} c={c} />)}
    </>
  );
}

function CourseCard({ c }: { c: MyCourse }) {
  const { t } = useTranslation();
  const steps = Number(c.lessons) + (c.has_quiz ? 1 : 0);
  const doneSteps = c.lessons_done + (c.quiz_passed ? 1 : 0);
  const finished = c.status === 'done';
  const pct = finished ? 100 : steps ? Math.round((doneSteps / steps) * 100) : 0;
  return (
    <Link to={`/schulungen/${c.id}`} className="card course-card">
      <div className="row-between">
        <Translated text={c.title} lang={c.lang} className="title" inList />
        {finished ? <span className="chip ok">✓ {t('training.completed')}</span> : c.status === 'overdue' ? (
          <span className="chip danger">{t('training.overdue')}</span>
        ) : c.due_date && (
          <span className="chip">{t('training.dueBy', { date: formatDay(c.due_date) })}</span>
        )}
      </div>
      {c.repeat_months && (
        <div className="small muted">
          🔁 {t('courses.everyMonths', { count: c.repeat_months })}
          {finished && c.valid_until && ` · ${t('courses.validUntil', { date: formatDay(c.valid_until) })}`}
          {c.status === 'overdue' && c.due_date && ` · ${t('training.dueBy', { date: formatDay(c.due_date) })}`}
        </div>
      )}
      {c.description && <Translated text={c.description} lang={c.lang} as="p" className="small muted clamp" inList />}
      <div className="progress"><div style={{ width: `${pct}%` }} /></div>
      <div className="small muted">{t('training.progress', { done: doneSteps, total: steps })}</div>
    </Link>
  );
}
