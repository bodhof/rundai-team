import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { supabase, type Department } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { compressImage, uploadFile } from '../../lib/storage';
import { notifyPost } from '../../lib/feed';
import { Sheet } from '../../components/Sheet';
import { ImageIcon } from '../../components/Icons';

export function PostComposer({ mode, onClose, onPosted }: { mode: null | 'post' | 'poll'; onClose: () => void; onPosted: () => void }) {
  const { t } = useTranslation();
  const { employee } = useAuth();
  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dept, setDept] = useState('');
  const [pinned, setPinned] = useState(false);
  const [poll, setPoll] = useState(false);
  const [options, setOptions] = useState(['', '']);
  const [multi, setMulti] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [closes, setCloses] = useState('');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!mode) return;
    setBody(''); setFile(null); setPreview(null); setDept(''); setPinned(false);
    setPoll(mode === 'poll'); setOptions(['', '']); setMulti(false); setAnonymous(false); setCloses(''); setError('');
    supabase.from('departments').select('id, name, sort_order').order('sort_order').then(({ data }) => setDepartments(data ?? []));
  }, [mode]);

  function pickFile(f: File | null) {
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  }

  const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
  const valid = poll ? body.trim().length > 0 && cleanOptions.length >= 2 : body.trim().length > 0 || !!file;

  async function submit() {
    if (!valid || !employee) return;
    setBusy(true);
    setError('');
    try {
      const id = crypto.randomUUID();
      let image_path: string | null = null;
      if (file) image_path = await uploadFile('feed', id, await compressImage(file), file.name);
      const { error } = await supabase.from('posts').insert({
        id,
        author_id: employee.id,
        body: body.trim(),
        lang: i18n.language,
        image_path,
        department_id: dept || null,
        pinned,
        ...(poll ? {
          poll_options: cleanOptions,
          poll_multi: multi,
          poll_anonymous: anonymous,
          poll_closes_at: closes ? new Date(closes + 'T23:59:00').toISOString() : null,
        } : {}),
      });
      if (error) throw error;
      notifyPost(id);
      onPosted();
    } catch {
      setError(t('app.error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open={!!mode} onClose={onClose}>
      <h2>{poll ? t('feed.newPoll') : t('feed.newPost')}</h2>
      {error && <div className="notice error">{error}</div>}
      <label className="field">
        <span>{poll ? t('feed.question') : t('feed.text')}</span>
        <textarea rows={poll ? 2 : 5} value={body} onChange={(e) => setBody(e.target.value)} dir="auto" autoFocus />
      </label>

      {poll ? (
        <div className="field">
          <span className="label">{t('feed.options')}</span>
          <div className="stack">
            {options.map((o, i) => (
              <div key={i} className="row-start">
                <input type="text" value={o} placeholder={t('feed.option', { n: i + 1 })} dir="auto"
                  onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))} />
                {options.length > 2 && (
                  <button className="icon-btn" aria-label={t('chat.delete')} onClick={() => setOptions(options.filter((_, j) => j !== i))}>✕</button>
                )}
              </div>
            ))}
          </div>
          {options.length < 10 && (
            <button className="btn ghost small" onClick={() => setOptions([...options, ''])}>+ {t('feed.addOption')}</button>
          )}
          <label className="check"><input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} />{t('feed.allowMulti')}</label>
          <label className="check"><input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />{t('feed.anonymousVote')}</label>
          <label className="field"><span>{t('feed.closesOn')}</span><input type="date" value={closes} onChange={(e) => setCloses(e.target.value)} /></label>
        </div>
      ) : (
        <div className="field">
          {preview ? (
            <div className="compose-preview">
              <img src={preview} alt="" />
              <button className="btn ghost small" onClick={() => pickFile(null)}>{t('chat.delete')}</button>
            </div>
          ) : (
            <label className="btn secondary small file-btn">
              <ImageIcon /> {t('feed.addPhoto')}
              <input type="file" accept="image/*" hidden onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
            </label>
          )}
        </div>
      )}

      <label className="field">
        <span>{t('feed.audience')}</span>
        <select value={dept} onChange={(e) => setDept(e.target.value)}>
          <option value="">{t('feed.everyone')}</option>
          {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>
      <label className="check"><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />{t('feed.pinTop')}</label>

      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn secondary" onClick={onClose}>{t('app.cancel')}</button>
        <button className="btn" disabled={!valid || busy} onClick={submit}>{busy ? t('app.loading') : t('feed.publish')}</button>
      </div>
    </Sheet>
  );
}
