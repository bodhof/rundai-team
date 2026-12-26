import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { enablePush, getPushState, type PushState } from '../lib/push';
import { TestPush } from './TestPush';
import { isIOS, isStandalone } from '../lib/platform';

const BellIcon = ({ off }: { off: boolean }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 004 0" />
    {off && <path d="M4 4l16 16" />}
  </svg>
);

// Gut sichtbarer Schalter auf der Startseite: Benachrichtigungen an oder aus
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

  async function toggle() {
    setBusy(true);
    try {
      if (on) {
        await updateMe({ push_enabled: false });
      } else {
        const s = device === 'on' ? 'on' : await enablePush();
        setDevice(s);
        if (s === 'on') await updateMe({ push_enabled: true });
      }
    } catch {
      /* Zustand bleibt sichtbar unverändert */
    } finally {
      setBusy(false);
    }
  }

  const hint = needsInstall ? t('notify.needsInstall')
    : device === 'denied' ? t('notify.blocked')
    : device === 'unsupported' ? t('notify.unsupported')
    : on && employee.quiet_hours_enabled && !employee.push_only_on_duty ? t('notify.onQuiet', { from: employee.quiet_from.slice(0, 5), to: employee.quiet_to.slice(0, 5) })
    : on && employee.push_only_on_duty ? t('notify.onDutyOnly')
    : on ? t('notify.onText') : t('notify.offText');

  return (
    <div className={`notify-switch ${on ? 'on' : 'off'}`}>
      <span className="notify-icon"><BellIcon off={!on} /></span>
      <div className="grow">
        <div className="title">{t('notify.title')}: {on ? t('notify.on') : t('notify.off')}</div>
        <div className="small muted">{hint} <Link to="/profil">{t('notify.settings')}</Link></div>
        {on && <TestPush className="link-btn" />}
      </div>
      <button
        type="button" role="switch" aria-checked={on} aria-label={t('notify.title')}
        className={`switch ${on ? 'on' : ''}`} disabled={busy || blocked} onClick={toggle}
      ><span /></button>
    </div>
  );
}
