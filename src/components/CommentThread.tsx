import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import type { Comment } from '../lib/feed';
import { formatListTime } from '../lib/format';
import { Avatar } from './Avatar';
import { SendIcon } from './Icons';
import { Translated } from './Translated';

// Kurze Texte mit Namen untereinander, dazu ein Eingabefeld (Kommentare, Glückwünsche).
// onSend meldet, ob gespeichert wurde. Wenn nicht, bleibt der Text im Feld. Ohne onSend gibt es kein Feld.
export function CommentThread({ items, placeholder, maxLength, onSend, onDelete }: {
  items: Comment[]; placeholder: string; maxLength?: number;
  onSend?: (body: string) => Promise<boolean>; onDelete: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { employee, isManager } = useAuth();
  const [draft, setDraft] = useState('');

  async function send() {
    const body = draft.trim();
    if (!body || !onSend) return;
    setDraft('');
    if (!(await onSend(body))) setDraft(body);
  }

  return (
    <div className="comments">
      {items.map((c) => (
        <div key={c.id} className="comment">
          <Avatar id={c.author_id} name={c.author_name ?? '?'} className="small" />
          <div className="comment-bubble">
            <div className="row-between">
              <span className="small"><b>{c.author_name ?? t('chat.formerColleague')}</b> <span className="muted">{formatListTime(c.created_at)}</span></span>
              {(c.author_id === employee?.id || isManager) && (
                <button className="tr-toggle danger-text" onClick={() => onDelete(c.id)}>{t('chat.delete')}</button>
              )}
            </div>
            <Translated as="div" text={c.body} lang={c.lang} />
          </div>
        </div>
      ))}
      {onSend && (
        <div className="comment-input">
          <input
            type="text" value={draft} placeholder={placeholder} aria-label={placeholder} maxLength={maxLength}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
          />
          <button className="icon-btn send" disabled={!draft.trim()} onClick={send} aria-label={t('chat.send')}><SendIcon /></button>
        </div>
      )}
    </div>
  );
}
