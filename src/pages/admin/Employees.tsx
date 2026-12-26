import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { callFunction, supabase, type Department, type Employee } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { Sheet } from '../../components/Sheet';
import { EmployeeForm } from './EmployeeForm';
import { Avatar } from '../../components/Avatar';
import { LoginCodesBanner } from './LoginCodes';

export type EmployeeRow = Employee & { department_ids: string[] };

export function Employees() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<EmployeeRow[] | null>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [query, setQuery] = useState('');
  const [dept, setDept] = useState('');
  const [showBlocked, setShowBlocked] = useState(false);
  const [editing, setEditing] = useState<EmployeeRow | 'new' | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    const [emp, dep] = await Promise.all([
      supabase.from('employees').select('*, employee_departments(department_id)').order('first_name'),
      supabase.from('departments').select('*').order('sort_order').order('name'),
    ]);
    if (emp.error || dep.error) return setError(true);
    setRows(
      emp.data.map(({ employee_departments, ...e }) => ({
        ...(e as Employee),
        department_ids: (employee_departments as { department_id: string }[]).map((d) => d.department_id),
      })),
    );
    setDepartments(dep.data as Department[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const deptName = useMemo(() => new Map(departments.map((d) => [d.id, d.name])), [departments]);

  const filtered = (rows ?? []).filter((r) => {
    if (!showBlocked && !r.is_active) return false;
    if (dept && !r.department_ids.includes(dept)) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${r.first_name} ${r.last_name} ${r.phone}`.toLowerCase().includes(q.replace(/\s/g, '')) ||
      `${r.first_name} ${r.last_name}`.toLowerCase().includes(q);
  });

  if (error) return <div className="notice error">{t('app.error')}</div>;
  if (!rows) return <p className="muted">{t('app.loading')}</p>;

  return (
    <>
      <div className="stack" style={{ marginBottom: 14 }}>
        <input type="search" placeholder={t('admin.search')} value={query} onChange={(e) => setQuery(e.target.value)} />
        <select value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="">{t('admin.allDepartments')}</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={showBlocked} onChange={(e) => setShowBlocked(e.target.checked)} />
          <span>{t('admin.showBlocked')}</span>
        </label>
        <button className="btn" onClick={() => setEditing('new')}>+ {t('admin.add')}</button>
      </div>

      <ReleaseBanner rows={rows} onDone={load} />
      <LoginCodesBanner rows={rows} onDone={load} />
      <p className="small muted">{t('admin.count', { count: filtered.length })}</p>
      <div className="list">
        {filtered.map((r) => (
          <button key={r.id} className="list-item" onClick={() => setEditing(r)}>
            <Avatar id={r.id} name={`${r.first_name} ${r.last_name}`} className={r.is_active ? '' : 'inactive'} />
            <div className="grow">
              <div className="title">
                {r.first_name} {r.last_name}
              </div>
              <div>
                {!r.is_active && <span className="chip orange">{t('admin.blocked')}</span>}
                {r.is_active && !r.access_enabled && <span className="chip">🔒 {t('admin.notReleased')}</span>}
                {r.role !== 'employee' && <span className="chip ink">{t(`role.${r.role}`)}</span>}
                {r.department_ids.map((id) => (
                  <span key={id} className="chip">{deptName.get(id)}</span>
                ))}
              </div>
            </div>
          </button>
        ))}
      </div>

      <Sheet open={editing !== null} onClose={() => setEditing(null)}>
        {editing !== null && (
          <EmployeeForm
            employee={editing === 'new' ? null : editing}
            departments={departments}
            onDone={() => {
              setEditing(null);
              load();
            }}
            onChanged={load}
            onCancel={() => setEditing(null)}
          />
        )}
      </Sheet>
    </>
  );
}

// Hinweis und Knopf: Zugang für alle noch nicht freigegebenen Personen auf einmal freischalten
function ReleaseBanner({ rows, onDone }: { rows: EmployeeRow[]; onDone: () => void }) {
  const { t } = useTranslation();
  const { isOwner } = useAuth();
  const [busy, setBusy] = useState(false);
  const waiting = rows.filter((r) => r.is_active && !r.access_enabled).length;
  if (!waiting) return null;
  async function releaseAll() {
    if (!window.confirm(t('admin.releaseAllConfirm', { count: waiting }))) return;
    setBusy(true);
    try {
      await callFunction('admin-employees', { action: 'enable_access', all: true });
      onDone();
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="notice info">
      <div>🔒 {t('admin.waitingRelease', { count: waiting })}</div>
      {isOwner && <button className="btn small" style={{ marginTop: 8 }} disabled={busy} onClick={releaseAll}>{t('admin.releaseAll', { count: waiting })}</button>}
    </div>
  );
}
