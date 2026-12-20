import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase, type Department } from '../../lib/supabase';

type Row = Department & { employee_departments: { count: number }[] };

export function Departments() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('departments')
      .select('*, employee_departments(count)')
      .order('sort_order')
      .order('name');
    if (error) return setError(true);
    setRows(data as Row[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function run(p: PromiseLike<{ error: unknown }>) {
    setError(false);
    const { error } = await p;
    if (error) setError(true);
    load();
  }

  function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const sort_order = (rows?.length ?? 0) + 1;
    run(supabase.from('departments').insert({ name: name.trim(), sort_order }));
    setName('');
  }

  function rename(d: Row) {
    const n = window.prompt(t('admin.rename'), d.name);
    if (n && n.trim() && n.trim() !== d.name) run(supabase.from('departments').update({ name: n.trim() }).eq('id', d.id));
  }

  function remove(d: Row) {
    if (window.confirm(t('admin.deleteConfirm', { name: d.name }))) run(supabase.from('departments').delete().eq('id', d.id));
  }

  if (!rows) return <p className="muted">{t('app.loading')}</p>;
  return (
    <>
      {error && <div className="notice error">{t('app.error')}</div>}
      <div className="list">
        {rows.map((d) => (
          <div key={d.id} className="list-item" style={{ cursor: 'default' }}>
            <div className="grow">
              <div className="title">{d.name}</div>
              <div className="small muted">{t('admin.members', { count: d.employee_departments[0]?.count ?? 0 })}</div>
            </div>
            <button className="btn ghost small" onClick={() => rename(d)}>{t('admin.rename')}</button>
            <button className="btn ghost small" style={{ color: 'var(--danger)' }} onClick={() => remove(d)}>
              {t('admin.delete')}
            </button>
          </div>
        ))}
      </div>
      <form onSubmit={add} className="card">
        <label className="field">
          <span>{t('admin.newDepartment')}</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button className="btn secondary" disabled={!name.trim()}>{t('admin.addDepartment')}</button>
      </form>
    </>
  );
}
