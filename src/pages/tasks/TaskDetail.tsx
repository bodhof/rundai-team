import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { notifyTask, type Recurrence, type Task, type TaskList } from '../../lib/tasks';
import { todayISO } from '../../lib/format';
import { compressImage, signedUrl, uploadFile } from '../../lib/storage';
import { useSignedUrl } from '../../lib/useSignedUrl';
import { CheckCircle, ImageIcon, StarIcon } from '../../components/Icons';
import { TranslateToggle } from '../../components/Translated';
import { useContentTranslation } from '../../lib/translate';

const RECURRENCES: Recurrence[] = ['daily', 'weekdays', 'weekly', 'monthly'];

export function TaskDetail({ task, list, lists, inMyDay, names, onChange, onClose }: {
  task: Task; list?: TaskList; lists: TaskList[]; inMyDay: boolean; names: Map<string, string>;
  onChange: () => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const { employee, isManager } = useAuth();
  const me = employee!.id;
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [step, setStep] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const photo = useRef<HTMLInputElement>(null);
  const proofUrl = useSignedUrl('tasks', task.proof_path);
  const sharedList = list && list.owner_id === null;
  const canDelete = task.created_by === me || isManager;
  const tr = useContentTranslation([task.title, task.notes, ...task.task_steps.map((s) => s.title)], task.lang);
  const [interval, setInterval_] = useState(String(task.recurrence_interval ?? 1));
  useEffect(() => setInterval_(String(task.recurrence_interval ?? 1)), [task.id, task.recurrence_interval]);

  useEffect(() => {
    setTitle(task.title);
    setNotes(task.notes);
  }, [task.id, task.title, task.notes]);

  async function update(patch: Partial<Task>) {
    setError(null);
    const { error } = await supabase.from('tasks').update(patch).eq('id', task.id);
    if (error) setError(error.message.includes('assign_not_allowed') ? t('tasks.assignNotAllowed') : t('app.error'));
    onChange();
    return !error;
  }

  async function complete(done: boolean) {
    setError(null);
    const { error } = await supabase.rpc('complete_task', { p_task: task.id, p_done: done });
    if (error) setError(error.message.includes('photo_required') ? t('tasks.photoRequired') : t('app.error'));
    onChange();
  }

  async function uploadProof(f?: File) {
    if (!f) return;
    setBusy(true);
    try {
      const path = await uploadFile('tasks', task.id, await compressImage(f));
      const { error } = await supabase.from('tasks').update({ proof_path: path }).eq('id', task.id);
      if (error) throw error;
      if (!task.completed_at) await supabase.rpc('complete_task', { p_task: task.id, p_done: true });
      onChange();
    } catch {
      setError(t('app.error'));
    } finally {
      setBusy(false);
    }
  }

  async function toggleMyDay() {
    if (inMyDay) await supabase.from('task_my_day').delete().eq('task_id', task.id).eq('employee_id', me).eq('day', todayISO());
    else await supabase.from('task_my_day').insert({ task_id: task.id, employee_id: me, day: todayISO() });
    onChange();
  }

  async function addStep() {
    if (!step.trim()) return;
    await supabase.from('task_steps').insert({ task_id: task.id, title: step.trim(), position: task.task_steps.length });
    setStep('');
    onChange();
  }

  async function assign(value: string) {
    const ok = await update({ assigned_to: value || null });
    if (ok && value && value !== me) notifyTask(task.id);
  }

  async function remove() {
    if (!window.confirm(t('tasks.deleteConfirm'))) return;
    await supabase.from('tasks').delete().eq('id', task.id);
    onChange();
    onClose();
  }

  return (
    <div className="task-detail">
      <div className="row-start">
        <button className="check-btn" onClick={() => complete(!task.completed_at)}><CheckCircle done={!!task.completed_at} /></button>
        <input
          className="title-input"
          type="text"
          dir="auto"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title.trim() && title !== task.title && update({ title: title.trim() })}
        />
        <button className={`star-btn ${task.important ? 'on' : ''}`} onClick={() => update({ important: !task.important })}><StarIcon filled={task.important} /></button>
      </div>
      {tr.show(task.title) !== task.title && <p className="small muted" style={{ marginTop: 4 }} dir="auto">{tr.show(task.title)}</p>}
      <TranslateToggle tr={tr} />
      {error && <div className="notice error">{error}</div>}

      <div className="card tight">
        {task.task_steps.map((s) => (
          <div key={s.id} className="step-row">
            <button className="check-btn small" onClick={async () => { await supabase.from('task_steps').update({ done: !s.done }).eq('id', s.id); onChange(); }}>
              <CheckCircle done={s.done} />
            </button>
            <span className={`grow ${s.done ? 'strike' : ''}`}><span dir="auto">{tr.show(s.title)}</span></span>
            <button className="btn ghost small" onClick={async () => { await supabase.from('task_steps').delete().eq('id', s.id); onChange(); }} aria-label={t('tasks.deleteStep')}>✕</button>
          </div>
        ))}
        <form className="step-row" onSubmit={(e) => { e.preventDefault(); addStep(); }}>
          <span className="plus">+</span>
          <input type="text" className="bare" placeholder={t('tasks.addStep')} value={step} onChange={(e) => setStep(e.target.value)} />
        </form>
      </div>

      <div className="card tight stack">
        <button className={`btn ${inMyDay ? 'secondary' : 'ghost'} left`} onClick={toggleMyDay}>
          ☀ {inMyDay ? t('tasks.removeMyDay') : t('tasks.addMyDay')}
        </button>
        <label className="field inline">
          <span>📅 {t('tasks.due')}</span>
          <input type="date" value={task.due_date ?? ''} onChange={(e) => update({ due_date: e.target.value || null })} />
        </label>
        <label className="field inline">
          <span>🔁 {t('tasks.repeat')}</span>
          <select value={task.recurrence ?? ''} onChange={(e) => update({ recurrence: (e.target.value || null) as Recurrence | null })}>
            <option value="">{t('tasks.never')}</option>
            {RECURRENCES.map((r) => <option key={r} value={r}>{t(`tasks.rec.${r}`)}</option>)}
          </select>
        </label>
        {task.recurrence && task.recurrence !== 'weekdays' && (
          <label className="field inline">
            <span>{t('tasks.every')}</span>
            <span className="row-start interval">
              <input
                type="number" min={1} max={99} inputMode="numeric" value={interval}
                onChange={(e) => setInterval_(e.target.value)}
                onBlur={() => {
                  const n = Math.min(99, Math.max(1, parseInt(interval) || 1));
                  setInterval_(String(n));
                  if (n !== task.recurrence_interval) update({ recurrence_interval: n });
                }}
              />
              <span>{t(`tasks.unit.${task.recurrence}`, { count: Number(interval) || 1 })}</span>
            </span>
          </label>
        )}
        <label className="field inline">
          <span>📋 {t('tasks.list')}</span>
          <select value={task.list_id} onChange={(e) => update({ list_id: e.target.value })}>
            {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        {sharedList && (
          <label className="field inline">
            <span>👤 {t('tasks.assigned')}</span>
            {isManager ? (
              <select value={task.assigned_to ?? ''} onChange={(e) => assign(e.target.value)}>
                <option value="">{t('tasks.nobody')}</option>
                {[...names.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
              </select>
            ) : (
              <select value={task.assigned_to === me ? me : task.assigned_to ?? ''} onChange={(e) => assign(e.target.value)} disabled={!!task.assigned_to && task.assigned_to !== me}>
                <option value="">{t('tasks.nobody')}</option>
                <option value={me}>{t('tasks.me')}</option>
                {task.assigned_to && task.assigned_to !== me && <option value={task.assigned_to}>{names.get(task.assigned_to)}</option>}
              </select>
            )}
          </label>
        )}
        {isManager && sharedList && (
          <label className="check">
            <input type="checkbox" checked={task.requires_photo} onChange={(e) => update({ requires_photo: e.target.checked })} />
            <span>📷 {t('tasks.requirePhoto')}</span>
          </label>
        )}
      </div>

      {(task.requires_photo || task.proof_path) && (
        <div className="card tight">
          <h3>📷 {t('tasks.proof')}</h3>
          {proofUrl && <a href={proofUrl} target="_blank" rel="noreferrer"><img src={proofUrl} alt="" className="proof-img" /></a>}
          {!task.proof_path && <p className="small muted">{t('tasks.proofHint')}</p>}
          <input ref={photo} type="file" accept="image/*" capture="environment" hidden onChange={(e) => uploadProof(e.target.files?.[0])} />
          <button className="btn" disabled={busy} onClick={() => photo.current?.click()}>
            {busy ? t('app.loading') : task.proof_path ? t('tasks.newPhoto') : t('tasks.takePhoto')}
          </button>
        </div>
      )}

      <Attachments taskId={task.id} me={me} isManager={isManager} />

      <label className="field">
        <span>{t('tasks.notes')}</span>
        <textarea rows={3} dir="auto" value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== task.notes && update({ notes })} />
      </label>
      {tr.show(task.notes) !== task.notes && <p className="small muted" dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{tr.show(task.notes)}</p>}

      <p className="small muted">
        {task.created_by && t('tasks.createdBy', { name: names.get(task.created_by) ?? '' })}
        {task.completed_at && task.completed_by && ` · ${t('tasks.completedBy', { name: names.get(task.completed_by) ?? '' })}`}
      </p>
      <div className="row">
        {canDelete && <button className="btn danger" onClick={remove}>{t('admin.delete')}</button>}
        <button className="btn secondary" onClick={onClose}>{t('app.close')}</button>
      </div>
    </div>
  );
}

type Attachment = { id: string; path: string; name: string; type: 'image' | 'file'; created_by: string | null };

// Bilder und Dateien an einer Aufgabe
function Attachments({ taskId, me, isManager }: { taskId: string; me: string; isManager: boolean }) {
  const { t } = useTranslation();
  const [items, setItems] = useState<(Attachment & { url: string | null })[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = async () => {
    const { data } = await supabase.from('task_attachments').select('id, path, name, type, created_by').eq('task_id', taskId).order('created_at');
    const rows = (data ?? []) as Attachment[];
    setItems(await Promise.all(rows.map(async (r) => ({ ...r, url: await signedUrl('tasks', r.path) }))));
  };
  useEffect(() => {
    load();
  }, [taskId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function add(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(files)) {
        const isImage = f.type.startsWith('image/');
        const path = await uploadFile('tasks', taskId, isImage ? await compressImage(f) : f, f.name);
        await supabase.from('task_attachments').insert({ task_id: taskId, path, name: f.name, type: isImage ? 'image' : 'file', created_by: me });
      }
      await load();
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  async function remove(id: string) {
    if (!confirm(t('tasks.removeAttachment'))) return;
    await supabase.from('task_attachments').delete().eq('id', id);
    setItems((l) => l.filter((x) => x.id !== id));
  }

  return (
    <div className="card tight">
      <div className="row-between">
        <h3 style={{ margin: '8px 0' }}>{t('tasks.attachments')}</h3>
        <button className="btn ghost small" disabled={busy} onClick={() => input.current?.click()}>
          <ImageIcon /> {busy ? t('app.loading') : t('tasks.addAttachment')}
        </button>
      </div>
      <input ref={input} type="file" accept="image/*,application/pdf" multiple hidden onChange={(e) => add(e.target.files)} />
      {items.length > 0 && (
        <div className="attach-grid">
          {items.map((a) => (
            <div key={a.id} className="attach">
              {a.type === 'image' ? (
                <a href={a.url ?? '#'} target="_blank" rel="noreferrer"><img src={a.url ?? ''} alt={a.name} /></a>
              ) : (
                <a href={a.url ?? '#'} target="_blank" rel="noreferrer" className="attach-file">📄 <span className="ellipsis">{a.name}</span></a>
              )}
              {(a.created_by === me || isManager) && (
                <button className="attach-del" aria-label={t('chat.delete')} onClick={() => remove(a.id)}>✕</button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
