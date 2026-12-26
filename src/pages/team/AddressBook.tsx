import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase, type Department } from '../../lib/supabase';
import { SearchIcon } from '../../components/Icons';
import { PersonCard, type PersonContact } from '../../components/PersonCard';
import { useWhileVisible } from '../../lib/presence';

type Person = PersonContact & { role: string; department_ids: string[]; birthday_md: string | null };

const CACHE = 'rundai.addressbook';

export function AddressBook() {
  const { t } = useTranslation();
  const [people, setPeople] = useState<Person[] | null>(() => {
    const c = localStorage.getItem(CACHE);
    // „Im Dienst“ gilt nur für jetzt und wird nie aus dem Zwischenspeicher gezeigt
    return c ? (JSON.parse(c) as Person[]).map((p) => ({ ...p, on_duty: false })) : null;
  });
  const [departments, setDepartments] = useState<Department[]>([]);
  const [q, setQ] = useState('');
  const [dept, setDept] = useState<string>('');

  // Lädt auch später nach, damit „online“ aktuell bleibt
  const loadPeople = useCallback(() => {
    supabase.rpc('address_book').then(({ data }) => {
      if (data) {
        setPeople(data as Person[]);
        localStorage.setItem(CACHE, JSON.stringify(data));
      }
    });
  }, []);
  useWhileVisible(loadPeople);

  useEffect(() => {
    supabase.from('departments').select('id, name, sort_order').order('sort_order').then(({ data }) => setDepartments(data ?? []));
  }, []);

  const deptName = useMemo(() => new Map(departments.map((d) => [d.id, d.name])), [departments]);

  const shown = (people ?? []).filter((p) => {
    if (dept && !p.department_ids.includes(dept)) return false;
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return `${p.first_name} ${p.last_name} ${p.job_title} ${p.department_ids.map((d) => deptName.get(d)).join(' ')}`.toLowerCase().includes(s);
  });

  return (
    <div>
      <div className="page-head"><h1>{t('team.title')}</h1><span className="muted small">{t('team.count', { count: people?.length ?? 0 })}</span></div>
      <div className="search">
        <SearchIcon />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('team.search')} />
      </div>
      <div className="filter-chips">
        <button className={`chip button ${dept === '' ? 'on' : ''}`} onClick={() => setDept('')}>{t('team.all')}</button>
        {departments.map((d) => (
          <button key={d.id} className={`chip button ${dept === d.id ? 'on' : ''}`} onClick={() => setDept(d.id)}>{d.name}</button>
        ))}
      </div>

      <div className="people-grid">
        {shown.map((p) => <PersonCard key={p.id} p={p} departments={p.department_ids.flatMap((d) => deptName.get(d) ?? [])} />)}
      </div>
      {people && shown.length === 0 && <p className="muted center">{t('team.none')}</p>}
      <p className="small muted center" style={{ marginTop: 18 }}>{t('team.privacyHint')}</p>
    </div>
  );
}
