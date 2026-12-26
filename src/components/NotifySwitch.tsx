import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { enablePush, getPushState, type PushState } from '../lib/push';
import { isIOS, isStandalone } from '../lib/platform';

const BellOffIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 004 0" />
    <path d="M4 4l16 16" />
  </svg>
);

// Hinweis mit Schalter auf der Startseite, nur solange Benachrichtigungen aus sind.
// Ausschalten und Testnachricht liegen im Profil.
export function NotifySwitch() {
  const { t } = useTranslation();
  const { employee, updateMe } = useAuth();
  const [device, setDevice] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getPushState().then(setDevice);
  }, []);
  if (!employee || device === null) return null;

  const needsInstall = isIOS() && !isStandalone();
  const blocked = device === 'denied' || device === 'unsupported' || needsInstall;
  const on = !blocked && employee.push_enabled && device === 'on';

  if (on) return null;

  async function turnOn() {
    setBusy(true);
    try {
      const s = device === 'on' ? 'on' : await enablePush();
      setDevice(s);
      if (s === 'on') await updateMe({ push_enabled: true });
    } catch {
      /* Zustand bleibt sichtbar unverändert */
    } finally {
      setBusy(false);
    }
  }

  const hint = needsInstall ? t('notify.needsInstall')
    : device === 'denied' ? t('notify.blocked')
    : device === 'unsupported' ? t('notify.unsupported')
    : t('notify.offText');

  return (
    <div className="notify-switch off">
      <span className="notify-icon"><BellOffIcon /></span>
      <div className="grow">
        <div className="title">{t('notify.title')}: {t('notify.off')}</div>
        <div className="small muted">{hint} <Link to="/profil">{t('notify.settings')}</Link></div>
      </div>
      <button
        type="button" role="switch" aria-checked={false} aria-label={t('notify.title')}
        className="switch" disabled={busy || blocked} onClick={turnOn}
      ><span /></button>
    </div>
  );
}
