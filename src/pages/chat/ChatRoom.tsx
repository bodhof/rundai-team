import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { useUnread } from '../../lib/unread';
import { channelTitle, MESSAGE_FIELDS, notifyMessage, type ChannelKind, type Message } from '../../lib/chat';
import { formatDay, formatTime } from '../../lib/format';
import { compressImage, uploadFile } from '../../lib/storage';
import { useBack } from '../../lib/useBack';
import { useSignedUrl } from '../../lib/useSignedUrl';
import { Translated } from '../../components/Translated';
import { Sheet } from '../../components/Sheet';
import { BackIcon, CameraIcon, MicIcon, SendIcon, StopIcon } from '../../components/Icons';

type Channel = { id: string; kind: ChannelKind; name: string | null; is_all_staff: boolean };
type Member = { employee_id: string; name: string; role: string };
const PAGE = 50;

const messagesOf = (channelId: string) => supabase.from('messages').select(MESSAGE_FIELDS).eq('channel_id', channelId);
const newestFirst = { ascending: false };

// Die neuesten Nachrichten, oder die rund um eine bestimmte (aus der Suche geöffnet)
async function loadMessages(channelId: string, around: string | null): Promise<{ list: Message[]; older: boolean; newer: boolean }> {
  if (around) {
    const { data: target } = await messagesOf(channelId).eq('id', around).maybeSingle();
    if (target) {
      const half = PAGE / 2;
      const [before, after] = await Promise.all([
        messagesOf(channelId).lt('created_at', target.created_at).order('created_at', newestFirst).limit(half),
        messagesOf(channelId).gte('created_at', target.created_at).order('created_at').limit(half),
      ]);
      const [b, a] = [(before.data ?? []) as Message[], (after.data ?? []) as Message[]];
      return { list: [...b.reverse(), ...a], older: b.length === half, newer: a.length === half };
    }
  }
  const { data } = await messagesOf(channelId).order('created_at', newestFirst).limit(PAGE);
  const list = (data ?? []) as Message[];
  return { older: list.length === PAGE, newer: false, list: list.reverse() };
}

export function ChatRoom() {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation();
  const nav = useNavigate();
  const back = useBack('/chat');
  const [search] = useSearchParams();
  const wanted = search.get('nachricht');
  const { employee, isManager } = useAuth();
  const { refresh: refreshUnread } = useUnread();
  const [channel, setChannel] = useState<Channel | null>(null);
  const [title, setTitle] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  // true: Zwischen den gezeigten und den neuesten Nachrichten fehlen noch welche
  const [hasNewer, setHasNewer] = useState(false);
  const gap = useRef(false);
  const scrollTo = useRef<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [readersOf, setReadersOf] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const names = new Map(members.map((m) => [m.employee_id, m.name]));

  const markRead = useCallback(() => {
    if (!id) return;
    supabase.rpc('mark_channel_read', { p_channel: id }).then(() => refreshUnread());
  }, [id, refreshUnread]);

  const showGap = (newer: boolean) => {
    gap.current = newer;
    setHasNewer(newer);
  };

  useEffect(() => {
    if (!id || !employee) return;
    let alive = true;
    (async () => {
      const [{ data: ch }, { data: mem }, msgs, { data: me }, { data: list }] = await Promise.all([
        supabase.from('channels').select('id, kind, name, is_all_staff').eq('id', id).single(),
        supabase.rpc('channel_member_list', { p_channel: id }),
        loadMessages(id, wanted),
        supabase.from('channel_members').select('muted').eq('channel_id', id).eq('employee_id', employee.id).maybeSingle(),
        supabase.rpc('my_channels'),
      ]);
      if (!alive) return;
      if (!ch) return setError('notFound');
      setChannel(ch as Channel);
      setMembers((mem ?? []) as Member[]);
      const found = wanted && msgs.list.some((m) => m.id === wanted) ? wanted : null;
      scrollTo.current = found;
      stickToBottom.current = !found;
      setMessages(msgs.list);
      setHasMore(msgs.older);
      showGap(msgs.newer);
      setMuted(Boolean(me?.muted));
      const row = (list ?? []).find((r: { id: string }) => r.id === id);
      setTitle(channelTitle({ name: row?.name ?? ch.name, kind: ch.kind }, t));
      // Bei einer Lücke hat man die neuesten Nachrichten noch nicht gesehen
      if (!msgs.newer) markRead();
    })();

    const sub = supabase
      .channel(`room-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `channel_id=eq.${id}` }, (p) => {
        const m = p.new as Message;
        setMessages((prev) => {
          const i = prev.findIndex((x) => x.id === m.id);
          if (i >= 0) return prev.map((x) => (x.id === m.id ? m : x));
          // Neue Nachrichten nicht hinter eine Lücke hängen, sie kommen beim Nachladen
          return p.eventType === 'INSERT' && !gap.current ? [...prev, m] : prev;
        });
        if (!gap.current && document.visibilityState === 'visible') markRead();
      })
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(sub);
    };
  }, [id, wanted, employee, markRead, t]);

  useLayoutEffect(() => {
    if (scrollTo.current) {
      const target = document.getElementById(`nachricht-${scrollTo.current}`);
      if (!target) return;
      scrollTo.current = null;
      target.scrollIntoView({ block: 'center' });
    } else if (stickToBottom.current) bottom.current?.scrollIntoView({ block: 'end' });
  }, [messages, channel]);

  useEffect(() => {
    const onScroll = () => {
      stickToBottom.current = window.innerHeight + window.scrollY >= document.body.scrollHeight - 120;
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  async function loadOlder() {
    if (!id || messages.length === 0) return;
    stickToBottom.current = false;
    const { data } = await messagesOf(id)
      .lt('created_at', messages[0].created_at)
      .order('created_at', { ascending: false }).limit(PAGE);
    setMessages((prev) => [...((data ?? []) as Message[]).reverse(), ...prev]);
    setHasMore((data ?? []).length === PAGE);
  }

  async function loadNewer() {
    if (!id || messages.length === 0) return;
    stickToBottom.current = false;
    const { data, error } = await messagesOf(id)
      .gt('created_at', messages[messages.length - 1].created_at)
      .order('created_at').limit(PAGE);
    if (error) return;
    setMessages((prev) => [...prev, ...(data as Message[])]);
    const newer = data.length === PAGE;
    showGap(newer);
    if (!newer) markRead();
  }

  function onSent() {
    stickToBottom.current = true;
    // Mitten im Verlauf geschrieben: zu den neuesten Nachrichten springen, dort steht die eigene
    if (gap.current) nav(`/chat/${id}`, { replace: true, state: { back } });
  }

  async function toggleMute() {
    if (!id || !employee) return;
    await supabase.from('channel_members').update({ muted: !muted }).eq('channel_id', id).eq('employee_id', employee.id);
    setMuted(!muted);
  }

  async function remove(m: Message) {
    if (!window.confirm(t('chat.deleteConfirm'))) return;
    await supabase.from('messages').update({ deleted_at: new Date().toISOString() }).eq('id', m.id);
  }

  if (error) return <div className="notice error">{t('chat.notFound')}</div>;
  if (!channel || !employee) return <p className="muted">{t('app.loading')}</p>;

  const canWrite = channel.kind !== 'announcement' || isManager;
  let lastDay = '';

  return (
    <div className="chat-room">
      <div className="chat-head">
        <Link to={back} className="icon-btn" aria-label={t('app.back')}><BackIcon /></Link>
        <button className="chat-title" onClick={() => setShowMembers(true)}>
          <span className="title ellipsis">{title}</span>
          <span className="small muted">
            {channel.kind === 'direct' ? t('chat.direct') : t('chat.members', { count: members.length })}
            {muted ? ` · ${t('chat.mutedShort')}` : ''}
          </span>
        </button>
      </div>

      {hasMore && (
        <button className="btn ghost small" style={{ width: '100%' }} onClick={loadOlder}>{t('chat.older')}</button>
      )}

      <div className="messages">
        {messages.length === 0 && <p className="muted center">{t('chat.noMessages')}</p>}
        {messages.map((m) => {
          const day = m.created_at.slice(0, 10);
          const showDay = day !== lastDay;
          lastDay = day;
          const own = m.sender_id === employee.id;
          return (
            <div key={m.id} id={`nachricht-${m.id}`} className={m.id === wanted ? 'found' : undefined}>
              {showDay && <div className="day-sep"><span>{formatDay(m.created_at)}</span></div>}
              <Bubble
                m={m}
                own={own}
                sender={channel.kind === 'direct' || own ? null : names.get(m.sender_id ?? '') ?? t('chat.formerColleague')}
                canSeeReaders={(own || isManager) && channel.kind !== 'direct'}
                canDelete={(own || isManager) && !m.deleted_at}
                onReaders={() => setReadersOf(m.id)}
                onDelete={() => remove(m)}
              />
            </div>
          );
        })}
        {hasNewer && (
          <button className="btn ghost small" style={{ width: '100%' }} onClick={loadNewer}>{t('chat.newer')}</button>
        )}
        <div ref={bottom} />
      </div>

      {canWrite ? (
        <Composer channelId={channel.id} lang={employee.language} senderId={employee.id} onSent={onSent} />
      ) : (
        <div className="composer readonly small muted">{t('chat.announcementOnly')}</div>
      )}

      <Sheet open={showMembers} onClose={() => setShowMembers(false)}>
        <h2>{title}</h2>
        <label className="check">
          <input type="checkbox" checked={muted} onChange={toggleMute} />
          <span>{t('chat.mute')}</span>
        </label>
        <p className="small muted">{t('chat.muteHint')}</p>
        {channel.kind !== 'direct' && (
          <>
            <h3>{t('chat.members', { count: members.length })}</h3>
            <div className="list">
              {members.map((m) => (
                <div key={m.employee_id} className="list-item" style={{ cursor: 'default' }}>
                  <div className="grow">{m.name}</div>
                  {m.role !== 'employee' && <span className="chip ink">{t(`role.${m.role}`)}</span>}
                </div>
              ))}
            </div>
          </>
        )}
        <button className="btn secondary" onClick={() => setShowMembers(false)}>{t('app.close')}</button>
      </Sheet>

      <Sheet open={readersOf !== null} onClose={() => setReadersOf(null)}>
        {readersOf && <Readers messageId={readersOf} onClose={() => setReadersOf(null)} />}
      </Sheet>
    </div>
  );
}

function Bubble({ m, own, sender, canSeeReaders, canDelete, onReaders, onDelete }: {
  m: Message; own: boolean; sender: string | null; canSeeReaders: boolean; canDelete: boolean;
  onReaders: () => void; onDelete: () => void;
}) {
  const { t } = useTranslation();
  const [menu, setMenu] = useState(false);
  if (m.deleted_at) {
    return <div className={`bubble-row ${own ? 'own' : ''}`}><div className="bubble deleted">{t('chat.deleted')}</div></div>;
  }
  return (
    <div className={`bubble-row ${own ? 'own' : ''}`}>
      <div className="bubble" onClick={() => setMenu(!menu)}>
        {sender && <div className="sender">{sender}</div>}
        {m.attachment_path && <Attachment m={m} />}
        {m.body && <Translated text={m.body} lang={m.lang} as="div" offer={menu && !own} />}
        <div className="meta">{formatTime(m.created_at)}</div>
        {menu && (canSeeReaders || canDelete) && (
          <div className="bubble-menu">
            {canSeeReaders && <button className="btn ghost small" onClick={onReaders}>{t('chat.readBy')}</button>}
            {canDelete && <button className="btn ghost small danger-text" onClick={onDelete}>{t('chat.delete')}</button>}
          </div>
        )}
      </div>
    </div>
  );
}

function Attachment({ m }: { m: Message }) {
  const { t } = useTranslation();
  const url = useSignedUrl('chat', m.attachment_path);
  if (!url) return <div className="attachment-loading">…</div>;
  if (m.attachment_type === 'image') {
    return (
      <a href={url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
        <img src={url} alt={t('chat.photo')} className="chat-image" loading="lazy" />
      </a>
    );
  }
  if (m.attachment_type === 'audio') return <audio src={url} controls preload="metadata" className="chat-audio" onClick={(e) => e.stopPropagation()} />;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="file-link" onClick={(e) => e.stopPropagation()}>
      📎 {m.attachment_name ?? t('chat.file')}
    </a>
  );
}

function Readers({ messageId, onClose }: { messageId: string; onClose: () => void }) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<{ employee_id: string; name: string; read: boolean }[] | null>(null);
  useEffect(() => {
    supabase.rpc('message_readers', { p_message: messageId }).then(({ data }) => setRows(data ?? []));
  }, [messageId]);
  const read = rows?.filter((r) => r.read) ?? [];
  const unread = rows?.filter((r) => !r.read) ?? [];
  return (
    <>
      <h2>{t('chat.readBy')}</h2>
      {!rows && <p className="muted">{t('app.loading')}</p>}
      {rows && (
        <>
          <h3>✓ {t('chat.read')} ({read.length})</h3>
          <p>{read.map((r) => r.name).join(', ') || '–'}</p>
          <h3>{t('chat.notRead')} ({unread.length})</h3>
          <p className="muted">{unread.map((r) => r.name).join(', ') || '–'}</p>
        </>
      )}
      <button className="btn secondary" onClick={onClose}>{t('app.close')}</button>
    </>
  );
}

function Composer({ channelId, lang, senderId, onSent }: { channelId: string; lang: string; senderId: string; onSent: () => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [recording, setRecording] = useState<{ rec: MediaRecorder; started: number } | null>(null);
  const [seconds, setSeconds] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!recording) return;
    const i = setInterval(() => setSeconds(Math.round((Date.now() - recording.started) / 1000)), 500);
    return () => clearInterval(i);
  }, [recording]);

  async function send(extra: { attachment_path?: string; attachment_type?: string; attachment_name?: string } = {}) {
    const body = extra.attachment_path ? text.trim() : text.trim();
    if (!body && !extra.attachment_path) return;
    setBusy(true);
    setError(false);
    const { data, error } = await supabase
      .from('messages')
      .insert({ channel_id: channelId, sender_id: senderId, body, lang, ...extra })
      .select('id')
      .single();
    setBusy(false);
    if (error || !data) return setError(true);
    setText('');
    if (area.current) area.current.style.height = '';
    onSent();
    notifyMessage(data.id);
  }

  async function onFile(f: File | undefined) {
    if (!f) return;
    setBusy(true);
    try {
      const isImage = f.type.startsWith('image/');
      const blob = isImage ? await compressImage(f) : f;
      const path = await uploadFile('chat', channelId, blob, f.name);
      await send({ attachment_path: path, attachment_type: isImage ? 'image' : 'file', attachment_name: f.name });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  }

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((m) => MediaRecorder.isTypeSupported(m));
      const rec = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        if ((rec as MediaRecorder & { cancelled?: boolean }).cancelled) return;
        const blob = new Blob(chunks, { type: (rec.mimeType || 'audio/webm').split(';')[0] });
        if (blob.size < 1000) return;
        setBusy(true);
        try {
          const path = await uploadFile('chat', channelId, blob);
          await send({ attachment_path: path, attachment_type: 'audio' });
        } catch {
          setError(true);
        } finally {
          setBusy(false);
        }
      };
      rec.start();
      setSeconds(0);
      setRecording({ rec, started: Date.now() });
    } catch {
      setError(true);
    }
  }

  function stopRecording(cancel = false) {
    if (!recording) return;
    (recording.rec as MediaRecorder & { cancelled?: boolean }).cancelled = cancel;
    recording.rec.stop();
    setRecording(null);
  }

  return (
    <div className="composer">
      {error && <div className="notice error small">{t('chat.sendFailed')}</div>}
      {recording ? (
        <div className="composer-row">
          <span className="rec-dot" />
          <span className="grow">{t('chat.recording')} {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
          <button className="btn ghost small" onClick={() => stopRecording(true)}>{t('app.cancel')}</button>
          <button className="icon-btn send" onClick={() => stopRecording(false)} aria-label={t('chat.send')}><StopIcon /></button>
        </div>
      ) : (
        <div className="composer-row">
          <button className="icon-btn" onClick={() => file.current?.click()} disabled={busy} aria-label={t('chat.attach')}><CameraIcon /></button>
          <input ref={file} type="file" accept="image/*,application/pdf" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          <textarea
            ref={area}
            rows={1}
            dir="auto"
            placeholder={t('chat.placeholder')}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = Math.min(e.target.scrollHeight, 140) + 'px';
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(pointer: fine)').matches) {
                e.preventDefault();
                send();
              }
            }}
          />
          {text.trim() ? (
            <button className="icon-btn send" onClick={() => send()} disabled={busy} aria-label={t('chat.send')}><SendIcon /></button>
          ) : (
            'MediaRecorder' in window && (
              <button className="icon-btn" onClick={startRecording} disabled={busy} aria-label={t('chat.voice')}><MicIcon /></button>
            )
          )}
        </div>
      )}
    </div>
  );
}
