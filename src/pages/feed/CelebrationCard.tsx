import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { CELEBRATION_EMOJIS, deleteWish, loadWishes, sendWish, setReaction, WISH_MAX, type Celebration, type Comment } from '../../lib/feed';
import { formatDay, todayISO } from '../../lib/format';
import { Avatar } from '../../components/Avatar';
import { CommentThread } from '../../components/CommentThread';
import { CakeIcon, CommentIcon, StarBadgeIcon } from '../../components/Icons';

// Geburtstag oder Dienstjubiläum mit Emojis und Glückwünschen des Teams
export function CelebrationCard({ celebration: c, onChange }: { celebration: Celebration; onChange: (patch: Partial<Celebration>) => void }) {
  const { t } = useTranslation();
  const { employee } = useAuth();
  const [wishes, setWishes] = useState<Comment[] | null>(null);
  const [reacting, setReacting] = useState(false);
  const mine = c.employee_id === employee?.id;
  // Die gefeierte Person sieht nur, was schon vergeben wurde
  const emojis = CELEBRATION_EMOJIS[c.kind]
    .map((emoji) => c.reactions.find((r) => r.emoji === emoji) ?? { emoji, names: [], mine: false })
    .filter((r) => !mine || r.names.length > 0);
  const given = emojis.filter((r) => r.names.length > 0);

  function show(list: Comment[]) {
    setWishes(list);
    onChange({ wishes: list.length });
  }

  async function react(emoji: string) {
    if (reacting) return;
    const me = `${employee!.first_name} ${employee!.last_name}`.trim();
    const old = c.reactions.find((r) => r.emoji === emoji) ?? { emoji, names: [], mine: false };
    const names = [...old.names];
    if (old.mine) names.splice(names.indexOf(me), 1);
    else names.push(me);
    setReacting(true);
    onChange({ reactions: [...c.reactions.filter((r) => r.emoji !== emoji), { emoji, names, mine: !old.mine }] });
    if (!(await setReaction(c, employee!.id, emoji, !old.mine))) {
      onChange({ reactions: c.reactions });
      alert(t('app.error'));
    }
    setReacting(false);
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
          <div className="title">{c.name}</div>
          <div className="small muted celebration-day">
            {c.kind === 'birthday' ? <CakeIcon /> : <StarBadgeIcon />}
            <span>
              {c.kind === 'birthday' ? t('feed.birthday') : t('feed.anniversary', { count: c.years ?? 0 })}
              {' · '}{formatDay(c.day)}
            </span>
          </div>
        </div>
      </div>
      {emojis.length > 0 && (
        <div className="reactions">
          {emojis.map((r) => (
            <button key={r.emoji} className={`reaction ${r.mine ? 'on' : ''}`} aria-pressed={r.mine} disabled={mine} onClick={() => react(r.emoji)}>
              <span className="emoji">{r.emoji}</span>{r.names.length > 0 && <span>{r.names.length}</span>}
            </button>
          ))}
        </div>
      )}
      {(mine || wishes) && given.length > 0 && (
        <div className="reaction-names small muted">
          {given.map((r) => <div key={r.emoji}>{r.emoji} <span dir="auto">{r.names.join(', ')}</span></div>)}
        </div>
      )}
      {(!mine || c.wishes > 0) && (
        <div className="celebration-actions">
          {c.wishes > 0 && (
            <button className="wish-count" onClick={toggle} aria-expanded={!!wishes}>
              <CommentIcon /> {t('feed.wishes', { count: c.wishes })}
            </button>
          )}
          {!mine && !wishes && <button className="btn small" onClick={toggle}>{t('feed.congratulate')}</button>}
          {wishes && <button className="btn ghost small" onClick={toggle}>{t('app.close')}</button>}
        </div>
      )}
      {wishes && (
        <CommentThread
          items={wishes} placeholder={t('feed.writeWish')} maxLength={WISH_MAX}
          onSend={mine ? undefined : send} onDelete={remove}
        />
      )}
    </div>
  );
}
