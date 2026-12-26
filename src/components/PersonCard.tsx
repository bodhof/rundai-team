import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { useAuth } from '../lib/auth';
import { presenceKind } from '../lib/presence';
import { formatDay, formatTime } from '../lib/format';
import { Avatar } from './Avatar';
import { ChatIcon, MailIcon, PhoneIcon } from './Icons';

export type PersonContact = {
  id: string; first_name: string; last_name: string; job_title: string;
  phone: string | null; email: string | null; last_seen_at?: string | null; on_duty?: boolean;
};

// Telefonnummer gut lesbar: +49 170 1234567
const pretty = (p: string) => (p.startsWith('+49') ? `0${p.slice(3, 6)} ${p.slice(6)}` : p);

function LastSeen({ at }: { at: string | null | undefined }) {
  const { t } = useTranslation();
  const kind = presenceKind(at);
  if (!at || kind === 'unknown') return null;
  if (kind === 'online') return <div className="small last-seen online">{t('team.onlineNow')}</div>;
  return (
    <div className="small muted last-seen">
      {kind === 'recent'
        ? t('team.lastSeenAt', { day: formatDay(at), time: formatTime(at) })
        : t('team.lastSeenOn', { day: formatDay(at) })}
    </div>
  );
}

// Eine Person mit Anruf- und Chat-Knopf, im Adressbuch und in der Suche
export function PersonCard({ p, departments }: { p: PersonContact; departments: string[] }) {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { pathname, search } = useLocation();
  const { employee } = useAuth();
  const name = `${p.first_name} ${p.last_name}`.trim();
  const sub = [p.job_title, ...departments].filter(Boolean).join(' · ');
  const me = p.id === employee?.id;

  async function chat() {
    const { data } = await supabase.rpc('open_direct_chat', { p_other: p.id });
    if (data) nav(`/chat/${data}`, { state: { back: pathname + search } });
  }

  return (
    <div className="person">
      <Avatar id={p.id} name={name} />
      <div className="grow">
        <div className="title ellipsis">{name}{me && <span className="muted small"> · {t('tasks.me')}</span>}</div>
        {p.on_duty && <span className="chip ok duty-chip">{t('duty.on')}</span>}
        {sub && <div className="small muted ellipsis">{sub}</div>}
        {p.phone && <div className="small muted phone-number" dir="ltr">{pretty(p.phone)}</div>}
        {!me && <LastSeen at={p.last_seen_at} />}
      </div>
      {!me && (
        <div className="person-actions">
          {p.phone && <a className="round-btn call" href={`tel:${p.phone}`} aria-label={t('team.call', { name })}><PhoneIcon /></a>}
          <button className="round-btn" onClick={chat} aria-label={t('team.message', { name })}><ChatIcon /></button>
          {p.email && <a className="round-btn" href={`mailto:${p.email}`} aria-label="E-Mail"><MailIcon /></a>}
        </div>
      )}
    </div>
  );
}
