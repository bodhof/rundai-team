import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { attachmentLabel, cachedChannels, channelTitle, loadChannels, type ChannelRow } from '../../lib/chat';
import { formatListTime } from '../../lib/format';
import { Sheet } from '../../components/Sheet';
import { ColleaguePicker } from '../../components/ColleaguePicker';
import { useAuth } from '../../lib/auth';
import { ChannelAvatar } from '../../components/ChannelAvatar';
import { SearchBox, SearchResults, useSearchQuery } from '../../components/Search';

export function ChatList() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { query, setQuery } = useSearchQuery();
  const { employee } = useAuth();
  const [rows, setRows] = useState<ChannelRow[] | null>(cachedChannels());
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    loadChannels().then((r) => { setRows(r); setError(false); }).catch(() => setError(true));
  }, []);

  useEffect(() => {
    load();
    const ch = supabase
      .channel('chatlist')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => setTimeout(load, 200))
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  async function openDirect(otherId: string) {
    const { data, error } = await supabase.rpc('open_direct_chat', { p_other: otherId });
    setPicking(false);
    if (!error && data) nav(`/chat/${data}`);
  }

  function preview(c: ChannelRow) {
    if (!c.last_sender && !c.last_body && !c.last_attachment_type) return t('chat.noMessages');
    const what = c.last_body || attachmentLabel(c.last_attachment_type, t);
    return c.kind === 'direct' ? what : `${c.last_sender ?? ''}: ${what}`;
  }

  return (
    <>
      <div className="page-head">
        <h1>{t('nav.chat')}</h1>
        <button className="btn small" onClick={() => setPicking(true)}>+ {t('chat.newDirect')}</button>
      </div>
      {(query || (rows && rows.length > 0)) && <SearchBox query={query} onQuery={setQuery} label={t('search.inChats')} />}
      {query && <SearchResults query={query} areas={['chats']} />}
      {error && !rows && <div className="notice error">{t('app.error')}</div>}
      {!rows && !error && <p className="muted">{t('app.loading')}</p>}
      {rows && rows.length === 0 && <div className="card empty"><p className="muted">{t('chat.empty')}</p></div>}
      {!query && rows && rows.length > 0 && (
        <div className="list">
          {rows.map((c) => (
            <Link key={c.id} to={`/chat/${c.id}`} className="list-item">
              <ChannelAvatar kind={c.kind} name={c.name} otherEmployeeId={c.other_employee_id} />
              <div className="grow">
                <div className="row-between">
                  <span className="title ellipsis">{channelTitle(c, t)}</span>
                  {c.last_message_at && <span className="small muted">{formatListTime(c.last_message_at)}</span>}
                </div>
                <div className="row-between">
                  <span className="small muted ellipsis" dir="auto">{preview(c)}</span>
                  {Number(c.unread) > 0 && <span className={`badge ${c.muted ? 'muted' : ''}`}>{c.unread}</span>}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
      <Sheet open={picking} onClose={() => setPicking(false)}>
        <h2>{t('chat.newDirect')}</h2>
        <ColleaguePicker excludeId={employee?.id} onPick={(c) => openDirect(c.id)} />
        <button className="btn ghost" onClick={() => setPicking(false)}>{t('app.cancel')}</button>
      </Sheet>
    </>
  );
}
