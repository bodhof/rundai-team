import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { deleteWish, loadWishes, sendWish, WISH_MAX, type Celebration, type Comment } from '../../lib/feed';
import { formatDay, todayISO } from '../../lib/format';
import { Avatar } from '../../components/Avatar';
import { CommentThread } from '../../components/CommentThread';
import { CakeIcon, CommentIcon, StarBadgeIcon } from '../../components/Icons';

// Geburtstag oder Dienstjubiläum mit den Glückwünschen des Teams
export function CelebrationCard({ celebration: c, onChange }: { celebration: Celebration; onChange: (c: Celebration) => void }) {
  const { t } = useTranslation();
  const { employee } = useAuth();
  const [wishes, setWishes] = useState<Comment[] | null>(null);
  const mine = c.employee_id === employee?.id;

  function show(list: Comment[]) {
    setWishes(list);
    onChange({ ...c, wishes: list.length });
  }

  async function toggle() {
    if (wishes) return setWishes(null);
    const list = await loadWishes(c);
    if (list) show(list);
    else alert(t('app.error'));
  }

  async function send(body: string) {
    if (!(await sendWish(c, employee!.id, body))) {
      alert(t('app.error'));
      return false;
    }
    const list = await loadWishes(c);
    if (list) show(list);
    return true;
  }

  async function remove(id: string) {
    if (!wishes || !confirm(t('feed.deleteWishConfirm'))) return;
    if (await deleteWish(id)) show(wishes.filter((w) => w.id !== id));
    else alert(t('app.error'));
  }

  return (
    <div className={`celebration ${c.day === todayISO() ? 'today' : ''}`}>
      <div className="celebration-head">
        <Avatar id={c.employee_id} name={c.name} />
        <div className="grow">
          <div className="title ellipsis">{c.name}</div>
          <div className="small muted row-start">
            <span className="inline-icon">{c.kind === 'birthday' ? <CakeIcon /> : <StarBadgeIcon />}</span>
            {c.kind === 'birthday' ? t('feed.birthday') : t('feed.anniversary', { count: c.years ?? 0 })}
            {' · '}{formatDay(c.day)}
          </div>
          {c.wishes > 0 && (
            <button className="wish-count" onClick={toggle} aria-expanded={!!wishes}>
              <CommentIcon /> {t('feed.wishes', { count: c.wishes })}
            </button>
          )}
        </div>
        {!mine && !wishes && <button className="btn small" onClick={toggle}>{t('feed.congratulate')}</button>}
        {wishes && <button className="btn ghost small" onClick={toggle}>{t('app.close')}</button>}
      </div>
      {wishes && (
        <CommentThread
          items={wishes} placeholder={t('feed.writeWish')} maxLength={WISH_MAX}
          onSend={mine ? undefined : send} onDelete={remove}
        />
      )}
    </div>
  );
}
