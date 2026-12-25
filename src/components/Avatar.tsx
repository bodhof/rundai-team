import { useState } from 'react';
import { useAvatarUrl } from '../lib/avatars';
import { initials } from '../lib/format';

// Rundes Profilbild; ohne Foto die Initialen
export function Avatar({ id, name, className = '' }: { id?: string | null; name: string; className?: string }) {
  const url = useAvatarUrl(id);
  const [broken, setBroken] = useState(false);
  return (
    <span className={`avatar ${className}`}>
      {url && !broken ? <img src={url} alt="" onError={() => setBroken(true)} /> : initials(name || '?')}
    </span>
  );
}
