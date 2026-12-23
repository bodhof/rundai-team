import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase, type Department } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import type { Course, Lesson } from '../../lib/training';
import { uploadFile, compressImage } from '../../lib/storage';
import { formatDay } from '../../lib/format';
import { BackIcon } from '../../components/Icons';
import { loadColleagues, fullName, type Colleague } from '../../components/ColleaguePicker';

type Tab = 'content' | 'quiz' | 'assign' | 'report';
type Question = { id?: string; question: string; options: string[]; correct_index: number };
type Assignment = { id: string; department_id: string | null; employee_id: string | null; due_date: string | null };
type ReportRow = { employee_id: string; name: string; departments: string | null; due_date: string | null; lessons_done: number; lessons: number; quiz_score: number | null; quiz_passed: boolean | null; completed_at: string | null };

export function CourseEditor() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const nav = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [tab, setTab] = useState<Tab>('content');
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    const [c, l] = await Promise.all([
      supabase.from('courses').select('*').eq('id', id).single(),
      supabase.from('course_lessons').select('*').eq('course_id', id).order('position'),
    ]);
    setCourse(c.data as Course);
    setLessons((l.data ?? []) as Lesson[]);
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  if (!course) return <p className="muted">{t('app.loading')}</p>;

  async function save(patch: Partial<Course>) {
    const { error } = await supabase.from('courses').update(patch).eq('id', course!.id);
    if (error) setNotice({ kind: 'error', text: t('app.error') });
    else setCourse({ ...course!, ...patch });
    return !error;
  }

  async function publish(on: boolean) {
    if (on && lessons.length === 0) return setNotice({ kind: 'error', text: t('courses.needLesson') });
    if (await save({ published: on }) && on) {
      await supabase.functions.invoke('notify', { body: { type: 'course', course_id: course!.id } });
      setNotice({ kind: 'ok', text: t('courses.publishedMsg') });
    }
  }

  async function remove() {
    if (!window.confirm(t('courses.deleteConfirm', { name: course!.title }))) return;
    await supabase.from('courses').delete().eq('id', course!.id);
    nav('/verwaltung/schulungen');
  }

  return (
    <>
      <div className="page-head">
        <Link to="/verwaltung/schulungen" className="icon-btn" aria-label={t('app.back')}><BackIcon /></Link>
        <h2 className="grow" style={{ marginBottom: 0 }}>{course.title}</h2>
        <span className={`chip ${course.published ? 'ok' : ''}`}>{course.published ? t('courses.published') : t('courses.draft')}</span>
      </div>
      {notice && <div className={`notice ${notice.kind}`}>{notice.text}</div>}
      <div className="segmented">
        {(['content', 'quiz', 'assign', 'report'] as Tab[]).map((k) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(`courses.tab.${k}`)}</button>
        ))}
      </div>

      {tab === 'content' && (
        <>
          <section className="card">
            <label className="field">
              <span>{t('courses.title')}</span>
              <input type="text" defaultValue={course.title} onBlur={(e) => e.target.value.trim() && e.target.value !== course.title && save({ title: e.target.value.trim() })} />
            </label>
            <label className="field">
              <span>{t('courses.description')}</span>
              <textarea rows={3} defaultValue={course.description} onBlur={(e) => e.target.value !== course.description && save({ description: e.target.value })} />
            </label>
            <div className="row">
              <label className="field">
                <span>{t('courses.passPercent')}</span>
                <input type="text" inputMode="numeric" defaultValue={course.pass_percent}
                  onBlur={(e) => { const n = Math.max(0, Math.min(100, Number(e.target.value) || 0)); save({ pass_percent: n }); }} />
              </label>
              <label className="field">
                <span>{t('courses.language')}</span>
                <select value={course.lang} onChange={(e) => save({ lang: e.target.value })}>
                  {['de', 'en', 'ar'].map((l) => <option key={l} value={l}>{t(`lang.${l}`)}</option>)}
                </select>
              </label>
            </div>
            <p className="small muted">{t('courses.languageHint')}</p>
          </section>

          <h3 className="section-label">{t('courses.lessons')}</h3>
          {lessons.map((l, i) => (
            <LessonEditor key={l.id} lesson={l} index={i} total={lessons.length} onChange={load}
              onMove={async (dir) => {
                const other = lessons[i + dir];
                if (!other) return;
                await Promise.all([
                  supabase.from('course_lessons').update({ position: other.position }).eq('id', l.id),
                  supabase.from('course_lessons').update({ position: l.position }).eq('id', other.id),
                ]);
                load();
              }} />
          ))}
          <button className="btn secondary" onClick={async () => {
            const pos = (lessons[lessons.length - 1]?.position ?? 0) + 1;
            await supabase.from('course_lessons').insert({ course_id: course.id, position: pos, title: t('courses.newLessonTitle', { n: lessons.length + 1 }) });
            load();
          }}>+ {t('courses.addLesson')}</button>

          <div className="stack" style={{ marginTop: 20 }}>
            {course.published ? (
              <button className="btn secondary" onClick={() => publish(false)}>{t('courses.unpublish')}</button>
            ) : (
              <button className="btn" onClick={() => publish(true)}>{t('courses.publish')}</button>
            )}
            <button className="btn danger" onClick={remove}>{t('courses.delete')}</button>
          </div>
        </>
      )}
      {tab === 'quiz' && <QuizEditor courseId={course.id} />}
      {tab === 'assign' && <Assignments course={course} />}
      {tab === 'report' && <Report course={course} />}
    </>
  );
}

function LessonEditor({ lesson, index, total, onChange, onMove }: { lesson: Lesson; index: number; total: number; onChange: () => void; onMove: (dir: -1 | 1) => void }) {
  const { t } = useTranslation();
  const file = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function update(patch: Partial<Lesson>) {
    const { error } = await supabase.from('course_lessons').update(patch).eq('id', lesson.id);
    setError(!!error);
    onChange();
  }

  async function upload(f?: File) {
    if (!f) return;
    const type = f.type === 'application/pdf' ? 'pdf' : f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') ? 'video' : null;
    if (!type) return setError(true);
    setBusy(true);
    try {
      const blob = type === 'image' ? await compressImage(f, 2000) : f;
      const path = await uploadFile('training', lesson.course_id, blob, f.name);
      if (lesson.media_path) await supabase.storage.from('training').remove([lesson.media_path]);
      await update({ media_path: path, media_type: type, media_name: f.name });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  }

  async function remove() {
    if (!window.confirm(t('courses.deleteLessonConfirm'))) return;
    if (lesson.media_path) await supabase.storage.from('training').remove([lesson.media_path]);
    await supabase.from('course_lessons').delete().eq('id', lesson.id);
    onChange();
  }

  return (
    <section className="card">
      <div className="row-between">
        <strong>{index + 1}.</strong>
        <div>
          <button className="btn ghost small" disabled={index === 0} onClick={() => onMove(-1)} aria-label="↑">↑</button>
          <button className="btn ghost small" disabled={index === total - 1} onClick={() => onMove(1)} aria-label="↓">↓</button>
          <button className="btn ghost small danger-text" onClick={remove}>{t('admin.delete')}</button>
        </div>
      </div>
      {error && <div className="notice error">{t('app.error')}</div>}
      <label className="field">
        <span>{t('courses.lessonTitle')}</span>
        <input type="text" defaultValue={lesson.title} onBlur={(e) => e.target.value !== lesson.title && update({ title: e.target.value })} />
      </label>
      <label className="field">
        <span>{t('courses.lessonText')}</span>
        <textarea rows={5} defaultValue={lesson.body} onBlur={(e) => e.target.value !== lesson.body && update({ body: e.target.value })} />
      </label>
      <div className="field">
        <span className="label">{t('courses.file')}</span>
        {lesson.media_path ? (
          <div className="row-between">
            <span className="small">{lesson.media_type === 'pdf' ? '📄' : lesson.media_type === 'video' ? '🎬' : '🖼'} {lesson.media_name}</span>
            <button className="btn ghost small danger-text" onClick={async () => {
              await supabase.storage.from('training').remove([lesson.media_path!]);
              update({ media_path: null, media_type: null, media_name: null });
            }}>{t('courses.removeFile')}</button>
          </div>
        ) : <p className="small muted">{t('courses.fileHint')}</p>}
        <input ref={file} type="file" accept="application/pdf,image/*,video/mp4,video/quicktime,video/webm" hidden onChange={(e) => upload(e.target.files?.[0])} />
        <button className="btn secondary" disabled={busy} onClick={() => file.current?.click()}>
          {busy ? t('courses.uploading') : lesson.media_path ? t('courses.replaceFile') : t('courses.uploadFile')}
        </button>
      </div>
      <label className="field">
        <span>{t('courses.videoLink')}</span>
        <input type="text" inputMode="url" placeholder="https://…" defaultValue={lesson.video_url ?? ''} onBlur={(e) => (e.target.value || null) !== lesson.video_url && update({ video_url: e.target.value.trim() || null })} />
      </label>
    </section>
  );
}

function QuizEditor({ courseId }: { courseId: string }) {
  const { t } = useTranslation();
  const [qs, setQs] = useState<Question[] | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    supabase.rpc('course_quiz_admin', { p_course: courseId }).then(({ data }) =>
      setQs(((data ?? []) as (Question & { options: string[] })[]).map((q) => ({ id: q.id, question: q.question, options: q.options, correct_index: q.correct_index }))),
    );
  }, [courseId]);

  if (!qs) return <p className="muted">{t('app.loading')}</p>;
  const set = (i: number, q: Question) => setQs(qs.map((x, j) => (j === i ? q : x)));

  async function saveAll() {
    const valid = qs!.filter((q) => q.question.trim() && q.options.filter((o) => o.trim()).length >= 2);
    const { error: delErr } = await supabase.from('quiz_questions').delete().eq('course_id', courseId);
    if (delErr) return setNotice({ kind: 'error', text: t('app.error') });
    if (valid.length) {
      const rows = valid.map((q, i) => {
        const opts = q.options.map((o) => o.trim());
        const kept = opts.filter(Boolean);
        const correct = Math.max(0, kept.indexOf(opts[q.correct_index]));
        return { course_id: courseId, position: i + 1, question: q.question.trim(), options: kept, correct_index: correct };
      });
      const { error } = await supabase.from('quiz_questions').insert(rows);
      if (error) return setNotice({ kind: 'error', text: t('app.error') });
    }
    setNotice({ kind: 'ok', text: t('courses.quizSaved', { count: valid.length }) });
  }

  return (
    <>
      <p className="muted">{t('courses.quizIntro')}</p>
      {notice && <div className={`notice ${notice.kind}`}>{notice.text}</div>}
      {qs.map((q, i) => (
        <section key={i} className="card">
          <div className="row-between">
            <strong>{t('courses.question')} {i + 1}</strong>
            <button className="btn ghost small danger-text" onClick={() => setQs(qs.filter((_, j) => j !== i))}>{t('admin.delete')}</button>
          </div>
          <input type="text" value={q.question} placeholder={t('courses.questionPlaceholder')} onChange={(e) => set(i, { ...q, question: e.target.value })} />
          <p className="small muted" style={{ margin: '10px 0 4px' }}>{t('courses.optionsHint')}</p>
          {q.options.map((o, j) => (
            <div key={j} className="option-row">
              <input type="radio" name={`c${i}`} checked={q.correct_index === j} onChange={() => set(i, { ...q, correct_index: j })} aria-label={t('courses.correct')} />
              <input type="text" value={o} placeholder={t('courses.option', { n: j + 1 })}
                onChange={(e) => set(i, { ...q, options: q.options.map((x, k) => (k === j ? e.target.value : x)) })} />
            </div>
          ))}
          {q.options.length < 6 && <button className="btn ghost small" onClick={() => set(i, { ...q, options: [...q.options, ''] })}>+ {t('courses.addOption')}</button>}
        </section>
      ))}
      <div className="stack">
        <button className="btn secondary" onClick={() => setQs([...qs, { question: '', options: ['', '', ''], correct_index: 0 }])}>+ {t('courses.addQuestion')}</button>
        <button className="btn" onClick={saveAll}>{t('courses.saveQuiz')}</button>
      </div>
    </>
  );
}

function Assignments({ course }: { course: Course }) {
  const { t } = useTranslation();
  const { employee } = useAuth();
  const [rows, setRows] = useState<Assignment[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [colleagues, setColleagues] = useState<Colleague[]>([]);
  const [target, setTarget] = useState('');
  const [due, setDue] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('course_assignments').select('*').eq('course_id', course.id).order('created_at');
    setRows((data ?? []) as Assignment[]);
  }, [course.id]);
  useEffect(() => {
    load();
    supabase.from('departments').select('*').order('sort_order').then(({ data }) => setDepartments((data ?? []) as Department[]));
    loadColleagues().then(setColleagues);
  }, [load]);

  const label = (a: Assignment) =>
    a.department_id ? `🏷 ${departments.find((d) => d.id === a.department_id)?.name ?? ''}` : `👤 ${fullName(colleagues.find((c) => c.id === a.employee_id) ?? { first_name: '', last_name: '' })}`;

  async function add() {
    if (!target || !employee) return;
    const [kind, id] = target.split(':');
    await supabase.from('course_assignments').insert({
      course_id: course.id, assigned_by: employee.id, due_date: due || null,
      department_id: kind === 'd' ? id : null, employee_id: kind === 'e' ? id : null,
    });
    setTarget('');
    load();
    if (course.published) supabase.functions.invoke('notify', { body: { type: 'course', course_id: course.id } });
  }

  async function remind() {
    const { data } = await supabase.functions.invoke('notify', { body: { type: 'course', course_id: course.id, remind: true } });
    setNotice(t('courses.reminderSent', { count: data?.sent ?? 0 }));
  }

  return (
    <>
      <p className="muted">{t('courses.assignIntro')}</p>
      {!course.published && <div className="notice info">{t('courses.notPublishedHint')}</div>}
      {notice && <div className="notice ok">{notice}</div>}
      <div className="list">
        {rows.length === 0 && <div className="list-item muted">{t('courses.noAssignments')}</div>}
        {rows.map((a) => (
          <div key={a.id} className="list-item" style={{ cursor: 'default' }}>
            <div className="grow">
              <div className="title">{label(a)}</div>
              {a.due_date && <div className="small muted">{t('training.dueBy', { date: formatDay(a.due_date) })}</div>}
            </div>
            <button className="btn ghost small danger-text" onClick={async () => { await supabase.from('course_assignments').delete().eq('id', a.id); load(); }}>{t('admin.delete')}</button>
          </div>
        ))}
      </div>
      <section className="card">
        <label className="field">
          <span>{t('courses.assignTo')}</span>
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="">–</option>
            <optgroup label={t('admin.departments')}>
              {departments.map((d) => <option key={d.id} value={`d:${d.id}`}>{d.name}</option>)}
            </optgroup>
            <optgroup label={t('admin.employees')}>
              {colleagues.map((c) => <option key={c.id} value={`e:${c.id}`}>{fullName(c)}</option>)}
            </optgroup>
          </select>
        </label>
        <label className="field">
          <span>{t('courses.dueDate')}</span>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <button className="btn" disabled={!target} onClick={add}>{t('courses.assign')}</button>
      </section>
      {course.published && rows.length > 0 && <button className="btn secondary" onClick={remind}>🔔 {t('courses.remind')}</button>}
    </>
  );
}

function Report({ course }: { course: Course }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  useEffect(() => {
    supabase.rpc('course_report', { p_course: course.id }).then(({ data }) => setRows((data ?? []) as ReportRow[]));
  }, [course.id]);
  if (!rows) return <p className="muted">{t('app.loading')}</p>;
  const done = rows.filter((r) => r.completed_at).length;
  return (
    <>
      <p><strong>{t('courses.reportSummary', { done, total: rows.length })}</strong></p>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>{t('courses.person')}</th>
              <th>{t('admin.departments')}</th>
              <th>{t('courses.lessons')}</th>
              <th>{t('training.quiz')}</th>
              <th>{t('courses.status')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.employee_id}>
                <td>{r.name}</td>
                <td className="muted">{r.departments}</td>
                <td>{r.lessons_done}/{r.lessons}</td>
                <td>{r.quiz_score == null ? '–' : `${r.quiz_score} %`}</td>
                <td>
                  {r.completed_at ? <span className="chip ok">✓ {formatDay(r.completed_at)}</span>
                    : r.due_date && r.due_date < new Date().toISOString().slice(0, 10) ? <span className="chip orange">{t('courses.overdue')}</span>
                    : <span className="chip">{t('courses.open')}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
