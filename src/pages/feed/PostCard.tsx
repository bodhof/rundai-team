import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import type { Comment, Post } from '../../lib/feed';
import { formatListTime } from '../../lib/format';
import { useContentTranslation } from '../../lib/translate';
import { useSignedUrl } from '../../lib/useSignedUrl';
import { Translated, TranslateToggle } from '../../components/Translated';
import { Sheet } from '../../components/Sheet';
import { CommentIcon, HeartIcon, PinIcon, SendIcon } from '../../components/Icons';
import { Avatar } from '../../components/Avatar';

export function PostCard({ post, onChange }: { post: Post; onChange: (p: Post | null) => void }) {
  const { t } = useTranslation();
  const { employee, isManager } = useAuth();
  const image = useSignedUrl('feed', post.image_path);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [draft, setDraft] = useState('');
  const [menu, setMenu] = useState(false);
  const [zoom, setZoom] = useState(false);

  async function toggleLike() {
    const liked = !post.liked;
    onChange({ ...post, liked, likes: post.likes + (liked ? 1 : -1) });
    const q = liked
      ? supabase.from('post_likes').insert({ post_id: post.id, employee_id: employee!.id })
      : supabase.from('post_likes').delete().eq('post_id', post.id).eq('employee_id', employee!.id);
    const { error } = await q;
    if (error) onChange(post);
  }

  async function openComments() {
    if (comments) return setComments(null);
    const { data } = await supabase.rpc('post_comment_list', { p_post: post.id });
    setComments((data ?? []) as Comment[]);
  }

  async function sendComment() {
    const body = draft.trim();
    if (!body) return;
    setDraft('');
    const { error } = await supabase.from('post_comments').insert({ post_id: post.id, author_id: employee!.id, body, lang: i18n.language });
    if (error) return setDraft(body);
    const { data } = await supabase.rpc('post_comment_list', { p_post: post.id });
    setComments((data ?? []) as Comment[]);
    onChange({ ...post, comments: post.comments + 1 });
  }

  async function deleteComment(id: string) {
    if (!confirm(t('feed.deleteCommentConfirm'))) return;
    await supabase.from('post_comments').delete().eq('id', id);
    setComments((c) => c?.filter((x) => x.id !== id) ?? null);
    onChange({ ...post, comments: Math.max(0, post.comments - 1) });
  }

  async function togglePin() {
    setMenu(false);
    const { error } = await supabase.from('posts').update({ pinned: !post.pinned }).eq('id', post.id);
    if (!error) onChange({ ...post, pinned: !post.pinned });
  }

  async function remove() {
    setMenu(false);
    if (!confirm(t('feed.deleteConfirm'))) return;
    const { error } = await supabase.from('posts').delete().eq('id', post.id);
    if (!error) onChange(null);
  }

  return (
    <article className={`card post ${post.pinned ? 'pinned' : ''}`}>
      <header className="post-head">
        <Avatar id={post.author_id} name={post.author_name ?? '?'} />
        <div className="grow">
          <div className="title">{post.author_name ?? t('chat.formerColleague')}</div>
          <div className="small muted">
            {formatListTime(post.created_at)}
            {' · '}{post.department_name ?? t('feed.everyone')}
          </div>
        </div>
        {post.pinned && <span className="pin-mark" title={t('feed.pinned')}><PinIcon /></span>}
        {isManager && (
          <button className="icon-btn" aria-label={t('feed.more')} onClick={() => setMenu(true)}>⋯</button>
        )}
      </header>

      {post.body && <Translated as="div" className="post-body" text={post.body} lang={post.lang} />}
      {image && (
        <button className="post-image" onClick={() => setZoom(true)}>
          <img src={image} alt="" loading="lazy" />
        </button>
      )}
      {post.poll_options && <Poll post={post} onChange={onChange} />}

      <footer className="post-actions">
        <button className={`action ${post.liked ? 'on' : ''}`} onClick={toggleLike} aria-pressed={post.liked}>
          <HeartIcon filled={post.liked} /> {post.likes > 0 && post.likes}
        </button>
        <button className="action" onClick={openComments}>
          <CommentIcon /> {post.comments > 0 ? post.comments : t('feed.comment')}
        </button>
      </footer>

      {comments && (
        <div className="comments">
          {comments.map((c) => (
            <div key={c.id} className="comment">
              <Avatar id={c.author_id} name={c.author_name ?? '?'} className="small" />
              <div className="comment-bubble">
                <div className="row-between">
                  <span className="small"><b>{c.author_name ?? t('chat.formerColleague')}</b> <span className="muted">{formatListTime(c.created_at)}</span></span>
                  {(c.author_id === employee?.id || isManager) && (
                    <button className="tr-toggle danger-text" onClick={() => deleteComment(c.id)}>{t('chat.delete')}</button>
                  )}
                </div>
                <Translated as="div" text={c.body} lang={c.lang} />
              </div>
            </div>
          ))}
          <div className="comment-input">
            <input
              type="text" value={draft} placeholder={t('feed.writeComment')}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendComment()}
            />
            <button className="icon-btn send" disabled={!draft.trim()} onClick={sendComment} aria-label={t('chat.send')}><SendIcon /></button>
          </div>
        </div>
      )}

      <Sheet open={menu} onClose={() => setMenu(false)}>
        <div className="stack">
          <button className="btn secondary" onClick={togglePin}>{post.pinned ? t('feed.unpin') : t('feed.pin')}</button>
          <button className="btn danger" onClick={remove}>{t('feed.delete')}</button>
          <button className="btn ghost" onClick={() => setMenu(false)}>{t('app.cancel')}</button>
        </div>
      </Sheet>
      <Sheet open={zoom} onClose={() => setZoom(false)}>
        {image && <img src={image} alt="" className="zoom-img" onClick={() => setZoom(false)} />}
      </Sheet>
    </article>
  );
}

function Poll({ post, onChange }: { post: Post; onChange: (p: Post) => void }) {
  const { t } = useTranslation();
  const { isManager } = useAuth();
  const options = post.poll_options ?? [];
  const tr = useContentTranslation(options, post.lang);
  const counts = post.poll_counts ?? options.map(() => 0);
  const mine = post.my_votes ?? [];
  const closed = !!post.poll_closes_at && new Date(post.poll_closes_at) < new Date();
  const [editing, setEditing] = useState(false);
  const [pick, setPick] = useState<number[]>(mine);
  const [voters, setVoters] = useState<{ option_index: number; name: string }[] | null>(null);
  const showResults = closed || (mine.length > 0 && !editing);
  const total = post.voters ?? 0;

  async function vote() {
    const { error } = await supabase.rpc('vote_poll', { p_post: post.id, p_options: pick });
    if (error) return alert(t('app.error'));
    const next = counts.slice();
    mine.forEach((i) => (next[i] = Math.max(0, next[i] - 1)));
    pick.forEach((i) => (next[i] += 1));
    const newTotal = total + (mine.length === 0 && pick.length > 0 ? 1 : 0) - (mine.length > 0 && pick.length === 0 ? 1 : 0);
    onChange({ ...post, poll_counts: next, my_votes: pick, voters: newTotal });
    setEditing(false);
  }

  async function showVoters() {
    const { data } = await supabase.rpc('poll_voters', { p_post: post.id });
    setVoters((data ?? []) as { option_index: number; name: string }[]);
  }

  const toggle = (i: number) =>
    setPick(post.poll_multi ? (pick.includes(i) ? pick.filter((x) => x !== i) : [...pick, i]) : [i]);

  return (
    <div className="poll">
      {options.map((o, i) =>
        showResults ? (
          <div key={i} className={`poll-result ${mine.includes(i) ? 'mine' : ''}`}>
            <div className="poll-bar" style={{ width: `${total ? Math.round((counts[i] / total) * 100) : 0}%` }} />
            <span className="grow" dir="auto">{tr.show(o)}</span>
            <span className="poll-pct">{total ? Math.round((counts[i] / total) * 100) : 0}%</span>
          </div>
        ) : (
          <label key={i} className={`poll-option ${pick.includes(i) ? 'on' : ''}`}>
            <input type={post.poll_multi ? 'checkbox' : 'radio'} name={`poll-${post.id}`} checked={pick.includes(i)} onChange={() => toggle(i)} />
            <span dir="auto">{tr.show(o)}</span>
          </label>
        ),
      )}
      <TranslateToggle tr={tr} />
      <div className="poll-foot small muted">
        <span>{t('feed.votes', { count: total })}</span>
        {post.poll_multi && <span> · {t('feed.multi')}</span>}
        {post.poll_anonymous && <span> · {t('feed.anonymous')}</span>}
        {post.poll_closes_at && <span> · {closed ? t('feed.closed') : t('feed.closesAt', { date: formatListTime(post.poll_closes_at) })}</span>}
      </div>
      <div className="row-start">
        {!showResults && <button className="btn small" disabled={pick.length === 0} onClick={vote}>{t('feed.vote')}</button>}
        {showResults && !closed && <button className="btn ghost small" onClick={() => { setPick(mine); setEditing(true); }}>{t('feed.changeVote')}</button>}
        {!post.poll_anonymous && total > 0 && (showResults || isManager) && (
          <button className="btn ghost small" onClick={showVoters}>{t('feed.whoVoted')}</button>
        )}
      </div>
      <Sheet open={!!voters} onClose={() => setVoters(null)}>
        <h2>{t('feed.whoVoted')}</h2>
        {options.map((o, i) => (
          <div key={i}>
            <div className="section-label">{tr.show(o)} · {counts[i]}</div>
            <div className="chips-row">
              {voters?.filter((v) => v.option_index === i).map((v) => <span key={v.name} className="chip">{v.name}</span>)}
            </div>
          </div>
        ))}
        <button className="btn secondary" style={{ marginTop: 16 }} onClick={() => setVoters(null)}>{t('app.close')}</button>
      </Sheet>
    </div>
  );
}
