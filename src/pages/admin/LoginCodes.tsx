import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { callFunction } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { formatPhone } from '../../../supabase/functions/_shared/phone.ts';
import { formatLoginCode } from '../../../supabase/functions/_shared/login-code.ts';
import { Sheet } from '../../components/Sheet';
import type { EmployeeRow } from './Employees';

const fullName = (e: EmployeeRow) => `${e.first_name} ${e.last_name}`.trim();

function useErrorText() {
  const { t } = useTranslation();
  return (e: unknown) => {
    const key = `admin.errors.${(e as Error).message}`;
    return t(key) === key ? t('app.error') : t(key);
  };
}

// Fester Code einer Person: vergeben, erneuern, löschen. Der Code ist nur direkt nach dem Vergeben sichtbar.
export function LoginCode({ employee, onChanged }: { employee: EmployeeRow; onChanged: () => void }) {
  const { t, i18n } = useTranslation();
  const errorText = useErrorText();
  const [setAt, setSetAt] = useState(employee.login_code_set_at);
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = fullName(employee);

  async function run(action: 'set_login_code' | 'remove_login_code', question: string | null) {
    if (question && !window.confirm(question)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await callFunction<{ code: string | null }>('admin-employees', { action, id: employee.id });
      setCode(res.code);
      setSetAt(res.code ? new Date().toISOString() : null);
      onChanged();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="field" style={{ marginBottom: 14 }}>
      <span style={{ display: 'block', fontWeight: 600, fontSize: '0.9rem', marginBottom: 6 }}>{t('admin.code')}</span>
      <div className="card">
        {error && <div className="notice error" role="alert">{error}</div>}
        {code ? (
          <div role="status">
            <div className="login-code">{formatLoginCode(code)}</div>
            <p className="small">{t('admin.codeOnce')}</p>
          </div>
        ) : (
          <p className="small muted">{setAt ? t('admin.codeSince', { date: new Date(setAt).toLocaleDateString(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }) }) : t('admin.codeText')}</p>
        )}
        <button
          type="button" className="btn small secondary" disabled={busy}
          onClick={() => run('set_login_code', setAt ? t('admin.codeRenewConfirm', { name }) : null)}
        >
          {busy ? t('app.loading') : setAt ? t('admin.codeRenew') : t('admin.codeCreate')}
        </button>
        {setAt && (
          <button type="button" className="btn small ghost" disabled={busy} onClick={() => run('remove_login_code', t('admin.codeRemoveConfirm', { name }))}>
            {t('admin.codeRemove')}
          </button>
        )}
      </div>
    </div>
  );
}

type NewCode = { name: string; phone: string; code: string };

// Codes für alle auf einmal, die noch keinen haben (nur Inhaber)
export function LoginCodesBanner({ rows, onDone }: { rows: EmployeeRow[]; onDone: () => void }) {
  const { t } = useTranslation();
  const { isOwner } = useAuth();
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [codes, setCodes] = useState<NewCode[] | null>(null);
  const [copied, setCopied] = useState(false);
  const missing = rows.filter((r) => r.is_active && !r.login_code_set_at).length;
  if (!isOwner || (!missing && !codes)) return null;

  async function createAll() {
    if (!window.confirm(t('admin.codesConfirm'))) return;
    setBusy(true);
    setError(null);
    try {
      const res = await callFunction<{ codes: { id: string; code: string }[] }>('admin-employees', { action: 'create_login_codes' });
      const code = new Map(res.codes.map((c) => [c.id, formatLoginCode(c.code)]));
      setCopied(false);
      setCodes(rows.filter((r) => code.has(r.id)).map((r) => ({ name: fullName(r), phone: formatPhone(r.phone), code: code.get(r.id)! })));
      onDone();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  const lines = (sep: string) => (codes ?? []).map((c) => [c.name.replaceAll(sep, ' '), c.phone, c.code].join(sep)).join('\r\n');

  async function copy() {
    try {
      await navigator.clipboard.writeText(lines('\t'));
      setCopied(true);
    } catch {
      setError(t('app.error'));
    }
  }

  function save() {
    // Das Zeichen am Anfang sorgt dafür, dass Excel Umlaute richtig liest
    const url = URL.createObjectURL(new Blob(['\ufeff' + lines(';')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'anmeldecodes.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <>
      {missing > 0 && (
        <div className="notice info">
          <div>🔑 {t('admin.codesMissing', { count: missing })}</div>
          {error && <div role="alert" style={{ color: 'var(--danger)' }}>{error}</div>}
          <button className="btn small" style={{ marginTop: 8 }} disabled={busy} onClick={createAll}>
            {busy ? t('app.loading') : t('admin.codesCreate')}
          </button>
        </div>
      )}
      <Sheet open={codes !== null} onClose={() => setCodes(null)}>
        <h2>{t('admin.codesTitle')}</h2>
        <div className="notice info">{t('admin.codesOnce')}</div>
        <div className="stack">
          <button className="btn" onClick={save}>{t('admin.codesSave')}</button>
          <button className="btn secondary" onClick={copy}>{copied ? t('admin.codesCopied') : t('admin.codesCopy')}</button>
        </div>
        <ul className="login-codes">
          {codes?.map((c) => (
            <li key={c.phone}>
              <span>{c.name}<small className="muted" dir="ltr">{c.phone}</small></span>
              <strong dir="ltr">{c.code}</strong>
            </li>
          ))}
        </ul>
        <button className="btn ghost" onClick={() => setCodes(null)}>{t('app.close')}</button>
      </Sheet>
    </>
  );
}
