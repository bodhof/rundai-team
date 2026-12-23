import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { initials } from '../lib/format';

export type Colleague = { id: string; first_name: string; last_name: string; role: string; department_ids: string[] };

let cache: Colleague[] | null = null;
export async function loadColleagues(): Promise<Colleague[]> {
  if (cache) return cache;
  const { data } = await supabase.rpc('list_colleagues');
  cache = (data ?? []) as Colleague[];
  return cache;
}

export const fullName = (c: { first_name: string; last_name: string }) => `${c.first_name} ${c.last_name}`.trim();

// Liste der Kolleginnen und Kollegen mit Suche
export function ColleaguePicker({ excludeId, onPick }: { excludeId?: string; onPick: (c: Colleague) => void }) {
  const { t } = useTranslation();
  const [all, setAll] = useState<Colleague[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => {
    loadColleagues().then(setAll);
  }, []);
  const list = all.filter((c) => c.id !== excludeId && fullName(c).toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <>
      <input type="search" placeholder={t('admin.search')} value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 10 }} autoFocus />
      <div className="list" style={{ maxHeight: '55vh', overflowY: 'auto' }}>
        {list.map((c) => (
          <button key={c.id} className="list-item" onClick={() => onPick(c)}>
            <div className="avatar">{initials(fullName(c))}</div>
            <div className="grow title">{fullName(c)}</div>
          </button>
        ))}
      </div>
    </>
  );
}
