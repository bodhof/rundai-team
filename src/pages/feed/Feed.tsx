import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { cachedFeed, loadCelebrations, loadFeed, loadPinned, type Celebration, type Post } from '../../lib/feed';
import { formatDay, locale, todayISO } from '../../lib/format';
import { CakeIcon, ImageIcon, PollIcon, StarBadgeIcon } from '../../components/Icons';
import { PostCard } from './PostCard';
import { PostComposer } from './PostComposer';
import { DutySwitch } from '../../components/DutySwitch';
import { NotifySwitch } from '../../components/NotifySwitch';
import { InstallCard } from '../../components/InstallHelp';
import { Avatar } from '../../components/Avatar';

function greeting(t: (k: string) => string) {
  const h = Number(new Date().toLocaleTimeString('de-DE', { hour: '2-digit', hour12: false, timeZone: 'Europe/Berlin' }).slice(0, 2));
  return h < 11 ? t('feed.morning') : h < 18 ? t('feed.day') : t('feed.evening');
}

export function Feed() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { employee, isManager } = useAuth();
  const [posts, setPosts] = useState<Post[] | null>(cachedFeed());
  const [pinned, setPinned] = useState<Post[]>([]);
  const [party, setParty] = useState<Celebration[]>([]);
  const [more, setMore] = useState(true);
  const [composer, setComposer] = useState<null | 'post' | 'poll'>(null);
  const [error, setError] = useState(false);

  const load = useCallback(() => {
    loadFeed().then((p) => { setPosts(p); setMore(p.length === 20); setError(false); }).catch(() => setError(true));
    loadPinned().then(setPinned);
  }, []);

  useEffect(() => {
    load();
    loadCelebrations().then(setParty);
    const ch = supabase
      .channel('feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, () => setTimeout(load, 300))
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  async function older() {
    if (!posts?.length) return;
    const p = await loadFeed(posts[posts.length - 1].created_at);
    setPosts([...posts, ...p]);
    setMore(p.length === 20);
  }

  async function congratulate(id: string) {
    const { data } = await supabase.rpc('open_direct_chat', { p_other: id });
    if (data) nav(`/chat/${data}`);
  }

  const update = (p: Post | null, id: string) => {
    const apply = (list: Post[]) => (p ? list.map((x) => (x.id === id ? p : x)) : list.filter((x) => x.id !== id));
    setPosts((l) => (l ? apply(l) : l));
    setPinned((l) => apply(l));
    if (p && p.pinned !== pinned.some((x) => x.id === id)) load();
  };

  const today = todayISO();
  const pinnedIds = new Set(pinned.map((p) => p.id));

  return (
    <div className="feed">
      <div className="greeting">
        <p className="muted">{new Date().toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1>{greeting(t)}, {employee?.first_name}</h1>
      </div>

      <InstallCard />
      <DutySwitch />
      <NotifySwitch />

      {party.length > 0 && (
        <div className="celebrations">
          {party.map((c) => (
            <div key={c.employee_id + c.kind} className={`celebration ${c.day === today ? 'today' : ''}`}>
              <Avatar id={c.employee_id} name={c.name} />
              <div className="grow">
                <div className="title ellipsis">{c.name}</div>
                <div className="small muted row-start">
                  <span className="inline-icon">{c.kind === 'birthday' ? <CakeIcon /> : <StarBadgeIcon />}</span>
                  {c.kind === 'birthday' ? t('feed.birthday') : t('feed.anniversary', { count: c.years ?? 0 })}
                  {' · '}{formatDay(c.day)}
                </div>
              </div>
              {c.day === today && c.employee_id !== employee?.id && (
                <button className="btn small" onClick={() => congratulate(c.employee_id)}>{t('feed.congratulate')}</button>
              )}
            </div>
          ))}
        </div>
      )}

      {isManager && (
        <div className="card composer-card">
          <button className="composer-open" onClick={() => setComposer('post')}>
            <Avatar id={employee?.id} name={employee ? `${employee.first_name} ${employee.last_name}` : ''} />
            <span className="muted grow">{t('feed.whatsNew')}</span>
          </button>
          <div className="composer-actions">
            <button className="btn ghost small" onClick={() => setComposer('post')}><ImageIcon /> {t('feed.photo')}</button>
            <button className="btn ghost small" onClick={() => setComposer('poll')}><PollIcon /> {t('feed.poll')}</button>
          </div>
        </div>
      )}

      {error && !posts && <div className="notice error">{t('app.error')}</div>}

      {pinned.map((p) => <PostCard key={'pin' + p.id} post={p} onChange={(n) => update(n, p.id)} />)}
      {posts?.filter((p) => !pinnedIds.has(p.id)).map((p) => (
        <PostCard key={p.id} post={p} onChange={(n) => update(n, p.id)} />
      ))}

      {posts && posts.length === 0 && pinned.length === 0 && (
        <div className="empty">
          <p className="muted">{t('feed.empty')}</p>
        </div>
      )}
      {more && posts && posts.length > 0 && (
        <button className="btn secondary" onClick={older}>{t('feed.older')}</button>
      )}

      <PostComposer mode={composer} onClose={() => setComposer(null)} onPosted={() => { setComposer(null); load(); }} />
    </div>
  );
}
