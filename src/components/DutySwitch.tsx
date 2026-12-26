import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { supabase } from '../lib/supabase';
import { usesDuty } from '../lib/duty';
import { useWhileVisible } from '../lib/presence';
import { formatTime } from '../lib/format';
import { isOnDuty } from '../../supabase/functions/_shared/mute.ts';
import { BriefcaseIcon } from './Icons';

// Schalter auf der Startseite: Jede Person sagt selbst, ob sie gerade im Dienst ist.
// Erscheint nur, wenn im Profil „Nur wenn ich im Dienst bin“ gewählt ist.
export function DutySwitch() {
  const { t } = useTranslation();
  const { employee } = useAuth();
  // undefined = noch nicht geladen
  const [until, setUntil] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const id = employee && usesDuty(employee) ? employee.id : undefined;

  const load = useCallback(() => {
    if (!id) return;
    supabase.from('employee_presence').select('on_duty_until').eq('employee_id', id).maybeSingle()
      .then(({ data, error: failed }) => {
        if (!failed) setUntil(data?.on_duty_until ?? null);
      });
  }, [id]);
  useWhileVisible(load);

  if (!id || until === undefined) return null;
  const on = isOnDuty(until);

  async function toggle() {
    setBusy(true);
    setError(false);
    const { data, error: failed } = await supabase.rpc('set_on_duty', { p_on: !on });
    if (failed) setError(true);
    else setUntil(data as string | null);
    setBusy(false);
  }

  return (
    <div className={`notify-switch duty ${on ? 'on' : 'off'}`}>
      <span className="notify-icon"><BriefcaseIcon /></span>
      <div className="grow">
        <div className="title">{on ? t('duty.on') : t('duty.off')}</div>
        <div className="small muted">{on && until ? t('duty.onText', { time: formatTime(until) }) : t('duty.offText')}</div>
        {error && <div className="small danger-text">{t('app.error')}</div>}
      </div>
      <button
        type="button" role="switch" aria-checked={on} aria-label={t('duty.on')}
        className={`switch ${on ? 'on' : ''}`} disabled={busy} onClick={toggle}
      ><span /></button>
    </div>
  );
}
