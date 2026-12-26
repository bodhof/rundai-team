import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import type { Course, Lesson, QuizQuestion } from '../../lib/training';
import { useSignedUrl } from '../../lib/useSignedUrl';
import { Translated, TranslateToggle } from '../../components/Translated';
import { BackIcon, CheckCircle } from '../../components/Icons';
import { useBack } from '../../lib/useBack';
import { useContentTranslation } from '../../lib/translate';

type Progress = { lessons_done: string[]; quiz_score: number | null; quiz_passed: boolean | null; completed_at: string | null };

export function CourseView() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const { employee } = useAuth();
  const back = useBack('/schulungen');
  const [search] = useSearchParams();
  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [openLesson, setOpenLesson] = useState<string | null>(search.get('lektion'));
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    if (!id || !employee) return;
    // Ist eine wiederkehrende Schulung abgelaufen, beginnt ein neuer Durchgang
    await supabase.rpc('start_course', { p_course: id });
    const [c, l, q, p] = await Promise.all([
      supabase.from('courses').select('*').eq('id', id).single(),
      supabase.from('course_lessons').select('*').eq('course_id', id).order('position'),
      supabase.rpc('course_quiz', { p_course: id }),
      supabase.from('course_progress').select('*').eq('course_id', id).eq('employee_id', employee.id).maybeSingle(),
    ]);
    if (c.error) return setError(true);
    setCourse(c.data as Course);
    setLessons((l.data ?? []) as Lesson[]);
    setQuiz((q.data ?? []) as QuizQuestion[]);
    setProgress((p.data as Progress) ?? { lessons_done: [], quiz_score: null, quiz_passed: null, completed_at: null });
  }, [id, employee]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) return <div className="notice error">{t('training.notFound')}</div>;
  if (!course || !progress) return <p className="muted">{t('app.loading')}</p>;

  const done = new Set(progress.lessons_done);
  const allLessonsDone = lessons.every((l) => done.has(l.id));

  async function markDone(lessonId: string) {
    await supabase.rpc('complete_lesson', { p_lesson: lessonId });
    const idx = lessons.findIndex((l) => l.id === lessonId);
    setOpenLesson(lessons[idx + 1]?.id ?? null);
    load();
  }

  return (
    <>
      <div className="page-head">
        <Link to={back} className="icon-btn" aria-label={t('app.back')}><BackIcon /></Link>
        <h1 style={{ marginBottom: 0 }} className="grow"><Translated text={course.title} lang={course.lang} /></h1>
      </div>
      {progress.completed_at && <div className="notice ok">✓ {t('training.completedMsg')}</div>}
      {course.description && <Translated text={course.description} lang={course.lang} as="p" />}

      <div className="list">
        {lessons.map((l, i) => (
          <div key={l.id} className={`lesson ${openLesson === l.id ? 'open' : ''}`}>
            <button className="list-item" onClick={() => setOpenLesson(openLesson === l.id ? null : l.id)}>
              <CheckCircle done={done.has(l.id)} />
              <span className="grow title">{i + 1}. <Translated text={l.title || t('training.lesson')} lang={course.lang} inList /></span>
              <span className="muted">{openLesson === l.id ? '▾' : '▸'}</span>
            </button>
            {openLesson === l.id && <LessonBody l={l} lang={course.lang} done={done.has(l.id)} onDone={() => markDone(l.id)} />}
          </div>
        ))}
      </div>

      {quiz.length > 0 && (
        <Quiz courseId={course.id} questions={quiz} lang={course.lang} locked={!allLessonsDone} passed={!!progress.quiz_passed}
          lastScore={progress.quiz_score} passPercent={course.pass_percent} onDone={load} />
      )}
    </>
  );
}

function LessonBody({ l, lang, done, onDone }: { l: Lesson; lang: string; done: boolean; onDone: () => void }) {
  const { t } = useTranslation();
  const url = useSignedUrl('training', l.media_path);
  return (
    <div className="lesson-body">
      {l.body && <Translated text={l.body} lang={lang} as="div" className="lesson-text" />}
      {l.media_type === 'image' && url && <img src={url} alt="" className="lesson-media" />}
      {l.media_type === 'video' && url && <video src={url} controls playsInline className="lesson-media" />}
      {l.media_type === 'pdf' && url && (
        <>
          <a className="btn secondary" href={url} target="_blank" rel="noreferrer">📄 {t('training.openPdf')}{l.media_name ? `: ${l.media_name}` : ''}</a>
          <iframe src={url} title={l.media_name ?? 'PDF'} className="pdf-frame" />
        </>
      )}
      {l.video_url && (
        <a className="btn secondary" href={l.video_url} target="_blank" rel="noreferrer">▶ {t('training.openVideo')}</a>
      )}
      {!done ? (
        <button className="btn" onClick={onDone}>✓ {t('training.markDone')}</button>
      ) : (
        <p className="small muted">✓ {t('training.lessonDone')}</p>
      )}
    </div>
  );
}

function Quiz({ courseId, questions, lang, locked, passed, lastScore, passPercent, onDone }: {
  courseId: string; questions: QuizQuestion[]; lang: string; locked: boolean; passed: boolean;
  lastScore: number | null; passPercent: number; onDone: () => void;
}) {
  const { t } = useTranslation();
  const [answers, setAnswers] = useState<(number | undefined)[]>([]);
  const [result, setResult] = useState<{ score: number; passed: boolean; correct: number[] | null } | null>(null);
  const [busy, setBusy] = useState(false);
  // Das ganze Quiz wird auf einmal übersetzt, sonst stünde an jeder Antwort ein eigener Knopf
  const tr = useContentTranslation(questions.flatMap((q) => [q.question, ...q.options]), lang);

  async function submit() {
    setBusy(true);
    const { data } = await supabase.rpc('submit_quiz', { p_course: courseId, p_answers: questions.map((_, i) => answers[i] ?? -1) });
    setBusy(false);
    const r = Array.isArray(data) ? data[0] : data;
    if (r) setResult(r);
    onDone();
  }

  return (
    <section className="card">
      <h2>{t('training.quiz')}</h2>
      {passed && !result && <div className="notice ok">✓ {t('training.quizPassed', { score: lastScore ?? 100 })}</div>}
      {locked && !passed && <p className="muted">{t('training.quizLocked')}</p>}
      {!locked && !passed && !result && <p className="small muted">{t('training.quizIntro', { pct: passPercent })}</p>}
      {result && (
        <div className={`notice ${result.passed ? 'ok' : 'error'}`}>
          {result.passed ? t('training.resultPassed', { score: result.score }) : t('training.resultFailed', { score: result.score, pct: passPercent })}
        </div>
      )}
      {!locked && !passed && (
        <>
          <p><TranslateToggle tr={tr} /></p>
          {questions.map((q, i) => (
            <fieldset key={q.id} className="quiz-q">
              <legend>{i + 1}. <span dir="auto">{tr.show(q.question)}</span></legend>
              {q.options.map((o, j) => (
                <label key={j} className="check">
                  <input type="radio" name={q.id} checked={answers[i] === j} onChange={() => { const a = [...answers]; a[i] = j; setAnswers(a); setResult(null); }} />
                  <span dir="auto">{tr.show(o)}</span>
                </label>
              ))}
            </fieldset>
          ))}
          <button className="btn" disabled={busy || questions.some((_, i) => answers[i] === undefined)} onClick={submit}>
            {result && !result.passed ? t('training.tryAgain') : t('training.submit')}
          </button>
        </>
      )}
    </section>
  );
}
