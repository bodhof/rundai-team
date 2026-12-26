import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { callFunction } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import type { Language } from '../../i18n';
import { formatPhone } from '../../../supabase/functions/_shared/phone.ts';

type PreviewUser = {
  connecteam_id: number;
  first_name: string;
  last_name: string;
  phone: string | null;
  email: string | null;
  role: 'employee' | 'manager' | 'owner';
  departments: string[];
  birthday: string | null;
  hire_date: string | null;
  job_title: string;
  language: Language;
  has_photo?: boolean;
  problem: string | null;
};
type Preview = {
  users: PreviewUser[]; new_departments: string[];
  fields_used?: { birthday: string[]; hire_date: string[]; job_title: string[] }; all_fields?: string[]; photos?: number;
};
const dmy = (d: string) => d.split('-').reverse().join('.');
type Result = { created: number; updated: number; photos?: number; failed: { name: string; reason: string }[]; new_departments: string[] };

export function Import() {
  const { t } = useTranslation();
  const { isOwner } = useAuth();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOwner) return <div className="notice info">{t('admin.importOwnerOnly')}</div>;

  async function run(mode: 'preview' | 'apply') {
    setBusy(true);
    setError(null);
    try {
      if (mode === 'preview') {
        setResult(null);
        setPreview(await callFunction<Preview>('import-connecteam', { mode }));
      } else {
        setResult(await callFunction<Result>('import-connecteam', { mode }));
        setPreview(null);
      }
    } catch (e) {
      const key = `admin.errors.${(e as Error).message}`;
      setError(t(key) === key ? `${t('app.error')} (${(e as Error).message})` : t(key));
    } finally {
      setBusy(false);
    }
  }

  const ok = preview?.users.filter((u) => !u.problem) ?? [];
  const bad = preview?.users.filter((u) => u.problem) ?? [];

  return (
    <>
      <section className="card">
        <h2>{t('admin.importTitle')}</h2>
        <p className="muted">{t('admin.importText')}</p>
        <button className="btn secondary" onClick={() => run('preview')} disabled={busy}>
          {busy ? t('app.loading') : t('admin.importPreview')}
        </button>
      </section>

      {error && <div className="notice error">{error}</div>}

      {result && (
        <div className="notice ok">
          {t('admin.importResult', { created: result.created, updated: result.updated })}{result.photos ? ` ${t('admin.importPhotosDone', { count: result.photos })}` : ''}
          {result.failed.length > 0 && (
            <ul>
              {result.failed.map((f, i) => (
                <li key={i}>
                  {f.name}: {t(`admin.errors.${f.reason}`, { defaultValue: f.reason })}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {preview && (
        <>
          {preview.fields_used && (
            <div className="notice info small">
              <div>{t('admin.importFields')}</div>
              <div>🎂 {t('admin.birthday')}: <b>{preview.fields_used.birthday.join(', ') || t('admin.importFieldNone')}</b></div>
              <div>📅 {t('admin.hireDate')}: <b>{preview.fields_used.hire_date.join(', ') || t('admin.importFieldNone')}</b></div>
              <div>💼 {t('admin.jobTitle')}: <b>{preview.fields_used.job_title.join(', ') || t('admin.importFieldNone')}</b></div>
              <div>📷 {t('admin.importPhotos', { count: preview.photos ?? 0 })}</div>
              {preview.all_fields && preview.all_fields.length > 0 && (
                <div className="muted" style={{ marginTop: 6 }}>{t('admin.importAllFields', { names: preview.all_fields.join(', ') })}</div>
              )}
            </div>
          )}
          {preview.new_departments.length > 0 && (
            <div className="notice info">{t('admin.importNewDepartments', { names: preview.new_departments.join(', ') })}</div>
          )}
          <p className="small muted">{t('admin.count', { count: ok.length })}</p>
          <div className="list">
            {ok.map((u) => (
              <div key={u.connecteam_id} className="list-item" style={{ cursor: 'default' }}>
                <div className="grow">
                  <div className="title">
                    {u.first_name} {u.last_name}
                  </div>
                  <div className="small muted" dir="ltr" style={{ textAlign: 'start' }}>{u.phone && formatPhone(u.phone)}</div>
                  {(u.job_title || u.birthday || u.hire_date) && (
                    <div className="small muted">
                      {[u.job_title, u.birthday && `🎂 ${dmy(u.birthday)}`, u.hire_date && `${t('admin.hireDate')} ${dmy(u.hire_date)}`].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  <div>
                    {u.role !== 'employee' && <span className="chip ink">{t(`role.${u.role}`)}</span>}
                    {u.departments.map((d) => (
                      <span key={d} className="chip">{d}</span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {bad.length > 0 && (
            <>
              <h3>{t('admin.importProblems')}</h3>
              <div className="list">
                {bad.map((u) => (
                  <div key={u.connecteam_id} className="list-item" style={{ cursor: 'default' }}>
                    <div className="grow">
                      <div className="title">{`${u.first_name} ${u.last_name}`.trim() || u.connecteam_id}</div>
                      <div className="small muted">{t(`admin.errors.${u.problem}`)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
          <button className="btn" onClick={() => run('apply')} disabled={busy || ok.length === 0}>
            {busy ? t('app.loading') : t('admin.importApply')}
          </button>
        </>
      )}
    </>
  );
}
