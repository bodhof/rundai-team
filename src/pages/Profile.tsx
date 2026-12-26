import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { callFunction } from '../lib/supabase';
import { formatPhone } from '../../supabase/functions/_shared/phone.ts';
import { LanguagePicker } from '../components/LanguagePicker';
import { PushToggle } from '../components/PushToggle';
import { InstallHelp } from '../components/InstallHelp';
import { isStandalone } from '../lib/platform';
import type { PushState } from '../lib/push';
import { PhotoEdit } from '../components/PhotoEdit';

const hhmm = (t: string) => t.slice(0, 5);

export function Profile() {
  const { t } = useTranslation();
  const { employee, departments, updateMe, signOut } = useAuth();
  const [push, setPush] = useState<PushState | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  if (!employee) return null;

  async function save(patch: Parameters<typeof updateMe>[0]) {
    setNotice(null);
    try {
      await updateMe(patch);
    } catch {
      setNotice({ kind: 'error', text: t('app.error') });
    }
  }

  async function sendTest() {
    setNotice(null);
    try {
      await callFunction('send-push', { test: true });
      setNotice({ kind: 'ok', text: t('profile.testSent') });
    } catch {
      setNotice({ kind: 'error', text: t('app.error') });
    }
  }


  return (
    <>
      <h1>{t('profile.title')}</h1>
      {notice && <div className={`notice ${notice.kind}`}>{notice.text}</div>}

      <section className="card">
        <div style={{ marginBottom: 12 }}>
          <div style={{ fontWeight: 600, fontSize: '1.1rem' }}>{employee.first_name} {employee.last_name}</div>
          <div className="muted">{t(`role.${employee.role}`)}</div>
        </div>
        <PhotoEdit employeeId={employee.id} name={`${employee.first_name} ${employee.last_name}`} self />
        <p className="small muted" style={{ marginBottom: 4 }}>{t('profile.phone')}</p>
        <p dir="ltr" style={{ textAlign: 'start' }}>{formatPhone(employee.phone)}</p>
        {departments.length > 0 && (
          <>
            <p className="small muted" style={{ marginBottom: 0 }}>{t('profile.departments')}</p>
            <div>
              {departments.map((d) => (
                <span key={d.id} className="chip">{d.name}</span>
              ))}
            </div>
          </>
        )}
      </section>

      <section className="card">
        <h2>{t('lang.choose')}</h2>
        <LanguagePicker value={employee.language} onChange={(l) => save({ language: l })} />
      </section>

      <section className="card">
        <h2>{t('profile.notifications')}</h2>
        <label className="check">
          <input
            type="checkbox"
            checked={employee.push_enabled}
            onChange={(e) => save({ push_enabled: e.target.checked })}
          />
          <span>{t('profile.pushAll')}</span>
        </label>
        {employee.push_enabled && (
          <div role="radiogroup" aria-label={t('profile.pushWhen')}>
            {[false, true].map((onlyDuty) => (
              <label key={String(onlyDuty)} className="check">
                <input
                  type="radio" name="push-when"
                  checked={(employee.push_only_on_duty ?? false) === onlyDuty}
                  onChange={() => save({ push_only_on_duty: onlyDuty })}
                />
                <span>{onlyDuty ? t('profile.pushOnDuty') : t('profile.pushAlways')}</span>
              </label>
            ))}
            {employee.push_only_on_duty && <p className="small muted">{t('profile.pushOnDutyHint')}</p>}
          </div>
        )}
        <p className="small muted" style={{ marginTop: 8 }}>{t('profile.pushOnThisDevice')}</p>
        <div className="stack">
          <PushToggle onChange={setPush} allowDisable />
          {push === 'on' && (
            <button className="btn secondary" onClick={sendTest}>
              {t('profile.test')}
            </button>
          )}
        </div>
      </section>

      <section className="card">
        <h2>{t('profile.quiet')}</h2>
        <p className="muted">{t('profile.quietText')}</p>
        <label className="check">
          <input
            type="checkbox"
            checked={employee.quiet_hours_enabled}
            onChange={(e) => save({ quiet_hours_enabled: e.target.checked })}
          />
          <span>{t('profile.quietOn')}</span>
        </label>
        {employee.quiet_hours_enabled && (
          <div className="row" style={{ marginTop: 10 }}>
            <label className="field">
              <span>{t('profile.from')}</span>
              <input type="time" value={hhmm(employee.quiet_from)} onChange={(e) => e.target.value && save({ quiet_from: e.target.value })} />
            </label>
            <label className="field">
              <span>{t('profile.to')}</span>
              <input type="time" value={hhmm(employee.quiet_to)} onChange={(e) => e.target.value && save({ quiet_to: e.target.value })} />
            </label>
          </div>
        )}
      </section>

      <section className="card">
        <h2>{t('profile.privacy')}</h2>
        <p className="muted">{t('profile.privacyText')}</p>
        <label className="check">
          <input type="checkbox" checked={employee.phone_visible} onChange={(e) => save({ phone_visible: e.target.checked })} />
          <span>{t('profile.phoneVisible')}</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={employee.birthday_visible} onChange={(e) => save({ birthday_visible: e.target.checked })} />
          <span>{t('profile.birthdayVisible')}</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={employee.last_seen_visible ?? true} onChange={(e) => save({ last_seen_visible: e.target.checked })} />
          <span>{t('profile.lastSeenVisible')}</span>
        </label>
        <p className="small muted">{t('profile.lastSeenHint')}</p>
      </section>

      {!isStandalone() && (
        <section className="card">
          <h2>{t('profile.install')}</h2>
          <InstallHelp />
        </section>
      )}

      <button className="btn danger" onClick={signOut}>
        {t('profile.logout')}
      </button>
    </>
  );
}
