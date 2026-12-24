import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import type { Course } from '../../lib/training';

type Row = Course & { course_lessons: { count: number }[]; course_assignments: { count: number }[] };

export function Courses() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { employee } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [stats, setStats] = useState<Map<string, { assigned: number; done: number; overdue: number }>>(new Map());

  useEffect(() => {
    supabase
      .from('courses')
      .select('*, course_lessons(count), course_assignments(count)')
      .order('created_at', { ascending: false })
      .then(({ data }) => setRows((data ?? []) as Row[]));
    supabase.rpc('course_overview').then(({ data }) =>
      setStats(new Map(((data ?? []) as { course_id: string; assigned: number; done: number; overdue: number }[]).map((r) => [r.course_id, r]))));
  }, []);

  async function create() {
    if (!employee) return;
    const { data } = await supabase
      .from('courses')
      .insert({ title: t('courses.untitled'), created_by: employee.id, lang: employee.language })
      .select('id')
      .single();
    if (data) nav(`/verwaltung/schulungen/${data.id}`);
  }

  if (!rows) return <p className="muted">{t('app.loading')}</p>;
  return (
    <>
      <button className="btn" onClick={create}>+ {t('courses.new')}</button>
      <div className="list" style={{ marginTop: 14 }}>
        {rows.length === 0 && <div className="list-item muted">{t('courses.none')}</div>}
        {rows.map((c) => (
          <Link key={c.id} to={`/verwaltung/schulungen/${c.id}`} className="list-item">
            <div className="grow">
              <div className="title">{c.title}</div>
              <div className="small muted">
                {t('courses.lessonCount', { count: c.course_lessons[0]?.count ?? 0 })}
                {c.repeat_months ? ` · 🔁 ${t('courses.everyMonths', { count: c.repeat_months })}` : ''}
              </div>
              {stats.get(c.id) && (
                <div className="chips-row" style={{ marginTop: 4 }}>
                  <span className="chip ok">✓ {stats.get(c.id)!.done}/{stats.get(c.id)!.assigned}</span>
                  {stats.get(c.id)!.overdue > 0 && <span className="chip danger">{t('courses.overdueCount', { count: stats.get(c.id)!.overdue })}</span>}
                </div>
              )}
            </div>
            <span className={`chip ${c.published ? 'ok' : ''}`}>{c.published ? t('courses.published') : t('courses.draft')}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
