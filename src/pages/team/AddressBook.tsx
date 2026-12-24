import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase, type Department } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { initials } from '../../lib/format';
import { ChatIcon, MailIcon, PhoneIcon, SearchIcon } from '../../components/Icons';

type Person = {
  id: string; first_name: string; last_name: string; job_title: string; role: string;
  department_ids: string[]; phone: string | null; email: string | null; birthday_md: string | null;
};

const CACHE = 'rundai.addressbook';

// Telefonnummer gut lesbar: +49 170 1234567
const pretty = (p: string) => (p.startsWith('+49') ? `0${p.slice(3, 6)} ${p.slice(6)}` : p);

export function AddressBook() {
  const { t } = useTranslation();
  const nav = useNavigate();
  const { employee } = useAuth();
  const [people, setPeople] = useState<Person[] | null>(() => {
    const c = localStorage.getItem(CACHE);
    return c ? JSON.parse(c) : null;
  });
  const [departments, setDepartments] = useState<Department[]>([]);
  const [q, setQ] = useState('');
  const [dept, setDept] = useState<string>('');

  useEffect(() => {
    supabase.rpc('address_book').then(({ data }) => {
      if (data) {
        setPeople(data as Person[]);
        localStorage.setItem(CACHE, JSON.stringify(data));
      }
    });
    supabase.from('departments').select('id, name, sort_order').order('sort_order').then(({ data }) => setDepartments(data ?? []));
  }, []);

  const deptName = useMemo(() => new Map(departments.map((d) => [d.id, d.name])), [departments]);

  const shown = (people ?? []).filter((p) => {
    if (dept && !p.department_ids.includes(dept)) return false;
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return `${p.first_name} ${p.last_name} ${p.job_title} ${p.department_ids.map((d) => deptName.get(d)).join(' ')}`.toLowerCase().includes(s);
  });

  async function chat(id: string) {
    const { data } = await supabase.rpc('open_direct_chat', { p_other: id });
    if (data) nav(`/chat/${data}`);
  }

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
        {shown.map((p) => {
          const name = `${p.first_name} ${p.last_name}`.trim();
          const sub = [p.job_title, ...p.department_ids.map((d) => deptName.get(d)).filter(Boolean)].filter(Boolean).join(' · ');
          return (
            <div key={p.id} className="person">
              <div className="avatar">{initials(name)}</div>
              <div className="grow">
                <div className="title ellipsis">{name}{p.id === employee?.id && <span className="muted small"> · {t('tasks.me')}</span>}</div>
                {sub && <div className="small muted ellipsis">{sub}</div>}
                {p.phone && <div className="small muted phone-number" dir="ltr">{pretty(p.phone)}</div>}
              </div>
              {p.id !== employee?.id && (
                <div className="person-actions">
                  {p.phone && <a className="round-btn call" href={`tel:${p.phone}`} aria-label={t('team.call', { name })}><PhoneIcon /></a>}
                  <button className="round-btn" onClick={() => chat(p.id)} aria-label={t('team.message', { name })}><ChatIcon /></button>
                  {p.email && <a className="round-btn" href={`mailto:${p.email}`} aria-label="E-Mail"><MailIcon /></a>}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {people && shown.length === 0 && <p className="muted center">{t('team.none')}</p>}
      <p className="small muted center" style={{ marginTop: 18 }}>{t('team.privacyHint')}</p>
    </div>
  );
}
