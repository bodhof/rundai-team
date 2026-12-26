import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { callFunction, supabase, isConfigured } from '../lib/supabase';
import { formatPhone, normalizePhone } from '../../supabase/functions/_shared/phone.ts';
import { formatLoginCode, LOGIN_CODE_LENGTH } from '../../supabase/functions/_shared/login-code.ts';
import { LanguagePicker } from '../components/LanguagePicker';

function errorKey(err: { status?: number; message?: string; code?: string }): string {
  const msg = (err.message ?? '').toLowerCase();
  if (err.code === 'user_banned' || msg.includes('banned')) return 'login.notReleased';
  if (err.status === 429 || msg.includes('rate') || msg.includes('too many')) return 'login.tooMany';
  if (msg.includes('signup') || msg.includes('not found') || err.code === 'otp_disabled') return 'login.unknownNumber';
  if (err.code === 'sms_send_failed' || msg.includes('sms') || msg.includes('provider')) return 'login.smsFailed';
  return 'app.error';
}

// Antworten der Server-Funktion "login-code"
const FIXED_ERRORS: Record<string, string> = {
  wrong: 'login.fixedWrong',
  locked: 'login.fixedLocked',
  not_released: 'login.notReleased',
  phone_invalid: 'login.phoneInvalid',
};

export function Login() {
  const { t } = useTranslation();
  const [phoneInput, setPhoneInput] = useState('');
  const [phone, setPhone] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [fixed, setFixed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e?: FormEvent) {
    e?.preventDefault();
    setError(null);
    const normalized = normalizePhone(phone ?? phoneInput);
    if (!normalized) return setError('login.phoneInvalid');
    setBusy(true);
    const { error } = await supabase.auth.signInWithOtp({ phone: normalized, options: { shouldCreateUser: false } });
    setBusy(false);
    if (error) return setError(errorKey(error));
    setPhone(normalized);
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!phone) return;
    setError(null);
    setBusy(true);
    const { error } = await supabase.auth.verifyOtp({ phone, token: code.trim(), type: 'sms' });
    setBusy(false);
    if (error) {
      const banned = error.code === 'user_banned' || /banned/i.test(error.message ?? '');
      setError(banned ? 'login.notReleased' : error.status === 429 ? 'login.tooMany' : 'login.codeWrong');
    }
  }

  async function signInFixed(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const normalized = normalizePhone(phoneInput);
    if (!normalized) return setError('login.phoneInvalid');
    setBusy(true);
    try {
      const tokens = await callFunction<{ access_token: string; refresh_token: string }>('login-code', { phone: normalized, code });
      const { error } = await supabase.auth.setSession(tokens);
      if (error) throw error;
    } catch (err) {
      setError(FIXED_ERRORS[(err as Error).message] ?? 'app.error');
    } finally {
      setBusy(false);
    }
  }

  // Zwischen SMS-Code und festem Code wechseln, die Nummer bleibt stehen
  function switchTo(toFixed: boolean) {
    setFixed(toFixed);
    setPhone(null);
    setCode('');
    setError(null);
  }

  const fixedButton = (
    <button type="button" className="btn ghost" onClick={() => switchTo(true)}>{t('login.useFixed')}</button>
  );

  return (
    <>
      <section className="hero">
        <img src="/logo-negativ.png" alt="Bodenmaiser Hof" />
        <h1>
          Rundai<span style={{ color: 'var(--orange)' }}>.</span>
          <span className="accent">Team</span>
        </h1>
        <p>{t('login.welcome')}</p>
      </section>

      <main className="screen" style={{ paddingBottom: 40 }}>
        {!isConfigured && <div className="notice error">{t('app.notConfigured')}</div>}
        {error && <div className="notice error" role="alert">{t(error)}</div>}

        {fixed ? (
          <form onSubmit={signInFixed} className="card">
            <label className="field">
              <span>{t('login.phoneLabel')}</span>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0170 1234567"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                autoFocus={!phoneInput}
              />
            </label>
            <label className="field">
              <span>{t('login.fixedLabel')}</span>
              <input
                className="code long"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={formatLoginCode(code)}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, LOGIN_CODE_LENGTH))}
                autoFocus={Boolean(phoneInput)}
              />
            </label>
            <p className="muted">{t('login.fixedHint')}</p>
            <div className="stack">
              <button className="btn" disabled={busy || !phoneInput.trim() || code.length < LOGIN_CODE_LENGTH}>
                {busy ? t('app.loading') : t('login.confirm')}
              </button>
              <button type="button" className="btn ghost" onClick={() => switchTo(false)}>{t('login.useSms')}</button>
            </div>
          </form>
        ) : !phone ? (
          <form onSubmit={sendCode} className="card">
            <label className="field">
              <span>{t('login.phoneLabel')}</span>
              <input
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0170 1234567"
                value={phoneInput}
                onChange={(e) => setPhoneInput(e.target.value)}
                autoFocus
              />
            </label>
            <p className="muted">{t('login.phoneHint')}</p>
            <div className="stack">
              <button className="btn" disabled={busy || !phoneInput.trim()}>
                {busy ? t('app.loading') : t('login.sendCode')}
              </button>
              {fixedButton}
            </div>
          </form>
        ) : (
          <form onSubmit={verify} className="card">
            <label className="field">
              <span>{t('login.codeLabel')}</span>
              <input
                className="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                autoFocus
              />
            </label>
            <p className="muted">
              {t('login.codeHint', { phone: '\u2066' + formatPhone(phone) + '\u2069' })}
            </p>
            <div className="stack">
              <button className="btn" disabled={busy || code.length < 6}>
                {busy ? t('app.loading') : t('login.confirm')}
              </button>
              <button type="button" className="btn ghost" onClick={() => sendCode()} disabled={busy}>
                {t('login.resend')}
              </button>
              {fixedButton}
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  setPhone(null);
                  setCode('');
                }}
              >
                {t('login.otherNumber')}
              </button>
            </div>
          </form>
        )}

        <LanguagePicker />
      </main>
    </>
  );
}
