import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { callFunction, supabase } from '../lib/supabase';
import { compressImage } from '../lib/storage';
import { refreshAvatars, setAvatarPath, useAvatarUrl } from '../lib/avatars';
import { Avatar } from './Avatar';

// Profilfoto anzeigen und ändern: selbst im Profil oder durch Manager in der Verwaltung
export function PhotoEdit({ employeeId, name, self = false }: { employeeId: string; name: string; self?: boolean }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const has = !!useAvatarUrl(employeeId);

  async function save(path: string | null) {
    if (self) {
      const { error } = await supabase.from('employees').update({ avatar_path: path }).eq('id', employeeId);
      if (error) throw error;
    } else {
      await callFunction('admin-employees', { action: 'set_avatar', id: employeeId, path });
    }
    setAvatarPath(employeeId, path);
  }

  async function upload(f?: File) {
    if (!f) return;
    setBusy(true);
    setError(false);
    try {
      const blob = await compressImage(f, 512, 0.85);
      const path = `${employeeId}/${crypto.randomUUID()}.jpg`;
      const { error } = await supabase.storage.from('avatars').upload(path, blob, { contentType: 'image/jpeg' });
      if (error) throw error;
      await save(path);
      refreshAvatars(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  return (
    <div className="avatar-edit">
      <Avatar id={employeeId} name={name} />
      <div className="stack" style={{ flex: 1 }}>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
        <button type="button" className="btn secondary small" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? t('app.loading') : has ? t('photo.change') : t('photo.add')}
        </button>
        {has && (
          <button type="button" className="btn ghost small" disabled={busy} onClick={() => save(null).catch(() => setError(true))}>{t('photo.remove')}</button>
        )}
        {error && <span className="small danger-text">{t('app.error')}</span>}
      </div>
    </div>
  );
}
