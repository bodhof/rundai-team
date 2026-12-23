import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase, type Department } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import type { TaskList } from '../../lib/tasks';
import { loadColleagues, fullName, type Colleague } from '../../components/ColleaguePicker';

// Liste anlegen oder bearbeiten. Manager können geteilte Listen für Abteilungen oder ausgewählte Personen anlegen.
export function ListForm({ list, canShare, onDone, onCancel }: {
  list: TaskList | null; canShare: boolean; onDone: (newId?: string) => void; onCancel: () => void;
}) {
  const { t } = useTranslation();
  const { employee } = useAuth();
  const [name, setName] = useState(list?.name ?? '');
  const [shared, setShared] = useState(list ? list.owner_id === null : false);
  const [departmentId, setDepartmentId] = useState(list?.department_id ?? '');
  const [members, setMembers] = useState<string[]>(list?.task_list_members.map((m) => m.employee_id) ?? []);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [colleagues, setColleagues] = useState<Colleague[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!canShare) return;
    supabase.from('departments').select('*').order('sort_order').then(({ data }) => setDepartments((data ?? []) as Department[]));
    loadColleagues().then(setColleagues);
  }, [canShare]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !employee) return;
    setError(false);
    if (list) {
      const { error } = await supabase.from('task_lists').update({ name: name.trim() }).eq('id', list.id);
      if (error) return setError(true);
      if (list.owner_id === null) {
        await supabase.from('task_list_members').delete().eq('list_id', list.id);
        if (members.length) await supabase.from('task_list_members').insert(members.map((m) => ({ list_id: list.id, employee_id: m })));
      }
      return onDone();
    }
    const { data, error } = await supabase
      .from('task_lists')
      .insert({
        name: name.trim(),
        owner_id: shared ? null : employee.id,
        department_id: shared && departmentId ? departmentId : null,
        created_by: employee.id,
      })
      .select('id')
      .single();
    if (error || !data) return setError(true);
    if (shared && members.length) await supabase.from('task_list_members').insert(members.map((m) => ({ list_id: data.id, employee_id: m })));
    onDone(data.id);
  }

  async function remove() {
    if (!list || !window.confirm(t('tasks.deleteListConfirm', { name: list.name }))) return;
    await supabase.from('task_lists').delete().eq('id', list.id);
    onDone();
  }

  return (
    <form onSubmit={submit}>
      <h2>{list ? t('tasks.editList') : t('tasks.newList')}</h2>
      {error && <div className="notice error">{t('app.error')}</div>}
      <label className="field">
        <span>{t('tasks.listName')}</span>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
      </label>
      {canShare && !list && (
        <div className="segmented">
          <button type="button" className={!shared ? 'on' : ''} onClick={() => setShared(false)}>{t('tasks.personal')}</button>
          <button type="button" className={shared ? 'on' : ''} onClick={() => setShared(true)}>{t('tasks.shared')}</button>
        </div>
      )}
      {canShare && shared && (
        <>
          {!list && (
            <label className="field">
              <span>{t('tasks.forDepartment')}</span>
              <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
                <option value="">{t('tasks.noDepartment')}</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
            </label>
          )}
          <div className="field">
            <span className="label">{t('tasks.extraMembers')}</span>
            <div className="card tight scroll-box">
              {colleagues.map((c) => (
                <label key={c.id} className="check">
                  <input type="checkbox" checked={members.includes(c.id)}
                    onChange={() => setMembers(members.includes(c.id) ? members.filter((m) => m !== c.id) : [...members, c.id])} />
                  <span>{fullName(c)}</span>
                </label>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="stack">
        <button className="btn">{t('app.save')}</button>
        {list && <button type="button" className="btn danger" onClick={remove}>{t('tasks.deleteList')}</button>}
        <button type="button" className="btn ghost" onClick={onCancel}>{t('app.cancel')}</button>
      </div>
    </form>
  );
}
