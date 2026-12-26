import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { callFunction, type Department, type Role } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { LANGUAGES, type Language } from '../../i18n';
import type { EmployeeRow } from './Employees';
import { PhotoEdit } from '../../components/PhotoEdit';
import { LoginCode } from './LoginCodes';

type Props = {
  employee: EmployeeRow | null;
  departments: Department[];
  onDone: () => void;
  onChanged: () => void;
  onCancel: () => void;
};

export function EmployeeForm({ employee, departments, onDone, onChanged, onCancel }: Props) {
  const { t } = useTranslation();
  const { employee: me, isOwner } = useAuth();
  const [form, setForm] = useState({
    first_name: employee?.first_name ?? '',
    last_name: employee?.last_name ?? '',
    phone: employee?.phone ?? '',
    email: employee?.email ?? '',
    role: (employee?.role ?? 'employee') as Role,
    language: (employee?.language ?? 'de') as Language,
    department_ids: employee?.department_ids ?? [],
    job_title: employee?.job_title ?? '',
    birthday: employee?.birthday ?? '',
    hire_date: employee?.hire_date ?? '',
  });
  const [grantNow, setGrantNow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSelf = employee?.id === me?.id;
  const canEdit = isOwner || employee?.role !== 'owner';
  // Codes von Managern und Inhabern vergibt nur der Inhaber (prüft auch der Server)
  const canSetCode = isOwner || isSelf || employee?.role === 'employee';
  const roles: Role[] = isOwner ? ['employee', 'manager', 'owner'] : ['employee', 'manager'];

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));
  const toggleDept = (id: string) =>
    set('department_ids', form.department_ids.includes(id) ? form.department_ids.filter((d) => d !== id) : [...form.department_ids, id]);

  function showError(e: unknown) {
    const code = (e as Error).message;
    const key = `admin.errors.${code}`;
    setError(t(key) === key ? t('app.error') : t(key));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (employee) await callFunction('admin-employees', { action: 'update', id: employee.id, employee: form });
      else await callFunction('admin-employees', { action: 'create', employee: form, access_enabled: grantNow });
      onDone();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  async function grantAccess() {
    if (!employee) return;
    setBusy(true);
    setError(null);
    try {
      await callFunction('admin-employees', { action: 'enable_access', ids: [employee.id] });
      onDone();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive() {
    if (!employee) return;
    const name = `${employee.first_name} ${employee.last_name}`.trim();
    if (employee.is_active && !window.confirm(t('admin.blockConfirm', { name }))) return;
    setBusy(true);
    setError(null);
    try {
      await callFunction('admin-employees', { action: 'set_active', id: employee.id, active: !employee.is_active });
      onDone();
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <h2>{employee ? `${employee.first_name} ${employee.last_name}` : t('admin.add')}</h2>
      {employee && <PhotoEdit employeeId={employee.id} name={`${employee.first_name} ${employee.last_name}`} />}
      {error && <div className="notice error">{error}</div>}
      <fieldset disabled={!canEdit || busy} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="row">
          <label className="field">
            <span>{t('admin.firstName')}</span>
            <input type="text" value={form.first_name} onChange={(e) => set('first_name', e.target.value)} required />
          </label>
          <label className="field">
            <span>{t('admin.lastName')}</span>
            <input type="text" value={form.last_name} onChange={(e) => set('last_name', e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>{t('admin.phone')}</span>
          <input type="tel" inputMode="tel" placeholder="0170 1234567" value={form.phone} onChange={(e) => set('phone', e.target.value)} required />
        </label>
        <label className="field">
          <span>{t('admin.email')}</span>
          <input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
        </label>
        <label className="field">
          <span>{t('admin.jobTitle')}</span>
          <input type="text" value={form.job_title} placeholder={t('admin.jobTitleHint')} onChange={(e) => set('job_title', e.target.value)} />
        </label>
        <div className="row">
          <label className="field">
            <span>{t('admin.birthday')}</span>
            <input type="date" value={form.birthday} max={new Date().toISOString().slice(0, 10)} onChange={(e) => set('birthday', e.target.value)} />
          </label>
          <label className="field">
            <span>{t('admin.hireDate')}</span>
            <input type="date" value={form.hire_date} onChange={(e) => set('hire_date', e.target.value)} />
          </label>
        </div>
        <div className="row">
          <label className="field">
            <span>{t('admin.role')}</span>
            <select value={form.role} onChange={(e) => set('role', e.target.value as Role)} disabled={isSelf}>
              {roles.map((r) => (
                <option key={r} value={r}>{t(`role.${r}`)}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t('admin.language')}</span>
            <select value={form.language} onChange={(e) => set('language', e.target.value as Language)}>
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>{t(`lang.${l}`)}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="field">
          <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem', marginBottom: 6 }}>{t('admin.departmentsLabel')}</span>
          <div className="card" style={{ padding: '4px 14px' }}>
            {departments.map((d) => (
              <label key={d.id} className="check">
                <input type="checkbox" checked={form.department_ids.includes(d.id)} onChange={() => toggleDept(d.id)} />
                <span>{d.name}</span>
              </label>
            ))}
          </div>
        </div>
        {!employee && (
          <label className="check">
            <input type="checkbox" checked={grantNow} onChange={(e) => setGrantNow(e.target.checked)} />
            <span>{t('admin.grantNow')}</span>
          </label>
        )}
        {employee && canSetCode && <LoginCode employee={employee} onChanged={onChanged} />}
        {employee && !employee.access_enabled && (
          <div className="notice info">
            {t('admin.notReleasedText')}
            {isOwner && <button type="button" className="btn small" style={{ marginTop: 8 }} disabled={busy} onClick={grantAccess}>{t('admin.grantAccess')}</button>}
          </div>
        )}
        <div className="stack">
          <button className="btn">{busy ? t('app.loading') : t('app.save')}</button>
          {employee && !isSelf && (
            <button type="button" className={employee.is_active ? 'btn danger' : 'btn secondary'} onClick={toggleActive}>
              {employee.is_active ? t('admin.block') : t('admin.unblock')}
            </button>
          )}
        </div>
      </fieldset>
      <button type="button" className="btn ghost" onClick={onCancel} style={{ marginTop: 10 }}>
        {t('app.cancel')}
      </button>
    </form>
  );
}
