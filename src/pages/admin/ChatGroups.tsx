import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase, type Department } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { Sheet } from '../../components/Sheet';
import { loadColleagues, fullName, type Colleague } from '../../components/ColleaguePicker';

type Group = { id: string; kind: 'group' | 'announcement' | 'department'; name: string | null; is_all_staff: boolean; channel_members: { employee_id: string }[] };

// Chat-Gruppen und Ankündigungskanäle verwalten. Abteilungs-Chats entstehen automatisch.
export function ChatGroups() {
  const { t } = useTranslation();
  const [rows, setRows] = useState<Group[] | null>(null);
  const [editing, setEditing] = useState<Group | 'new' | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('channels')
      .select('id, kind, name, is_all_staff, channel_members(employee_id)')
      .in('kind', ['group', 'announcement', 'department'])
      .order('kind')
      .order('name');
    setRows((data ?? []) as Group[]);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (!rows) return <p className="muted">{t('app.loading')}</p>;
  const kindLabel = (g: Group) => (g.is_all_staff ? t('groups.allStaff') : t(`groups.kind.${g.kind}`));

  return (
    <>
      <p className="muted">{t('groups.intro')}</p>
      <button className="btn" onClick={() => setEditing('new')}>+ {t('groups.new')}</button>
      <div className="list" style={{ marginTop: 14 }}>
        {rows.map((g) => (
          <button key={g.id} className="list-item" onClick={() => g.kind !== 'department' && !g.is_all_staff && setEditing(g)}
            style={g.kind === 'department' || g.is_all_staff ? { cursor: 'default' } : undefined}>
            <div className="grow">
              <div className="title">{g.name}</div>
              <div className="small muted">{kindLabel(g)} · {t('chat.members', { count: g.channel_members.length })}</div>
            </div>
            {g.kind !== 'department' && !g.is_all_staff && <span className="muted">›</span>}
          </button>
        ))}
      </div>
      <Sheet open={editing !== null} onClose={() => setEditing(null)}>
        {editing !== null && <GroupForm group={editing === 'new' ? null : editing} onDone={() => { setEditing(null); load(); }} />}
      </Sheet>
    </>
  );
}

function GroupForm({ group, onDone }: { group: Group | null; onDone: () => void }) {
  const { t } = useTranslation();
  const { employee } = useAuth();
  const [name, setName] = useState(group?.name ?? '');
  const [kind, setKind] = useState<'group' | 'announcement'>(group?.kind === 'announcement' ? 'announcement' : 'group');
  const [members, setMembers] = useState<string[]>(group?.channel_members.map((m) => m.employee_id) ?? (employee ? [employee.id] : []));
  const [colleagues, setColleagues] = useState<Colleague[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    loadColleagues().then(setColleagues);
    supabase.from('departments').select('*').order('sort_order').then(({ data }) => setDepartments((data ?? []) as Department[]));
  }, []);

  const addDepartment = (id: string) => {
    const ids = colleagues.filter((c) => c.department_ids.includes(id)).map((c) => c.id);
    setMembers([...new Set([...members, ...ids])]);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !employee) return;
    setError(false);
    let id = group?.id;
    if (group) {
      const { error } = await supabase.from('channels').update({ name: name.trim() }).eq('id', group.id);
      if (error) return setError(true);
    } else {
      const { data, error } = await supabase.from('channels').insert({ kind, name: name.trim(), created_by: employee.id }).select('id').single();
      if (error || !data) return setError(true);
      id = data.id;
    }
    const before = new Set(group?.channel_members.map((m) => m.employee_id) ?? []);
    const add = members.filter((m) => !before.has(m));
    const remove = [...before].filter((m) => !members.includes(m));
    if (add.length) await supabase.from('channel_members').insert(add.map((m) => ({ channel_id: id, employee_id: m })));
    if (remove.length) await supabase.from('channel_members').delete().eq('channel_id', id!).in('employee_id', remove);
    onDone();
  }

  async function remove() {
    if (!group || !window.confirm(t('groups.deleteConfirm', { name: group.name }))) return;
    await supabase.from('channels').delete().eq('id', group.id);
    onDone();
  }

  return (
    <form onSubmit={submit}>
      <h2>{group ? group.name : t('groups.new')}</h2>
      {error && <div className="notice error">{t('app.error')}</div>}
      <label className="field">
        <span>{t('groups.name')}</span>
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
      </label>
      {!group && (
        <div className="segmented">
          <button type="button" className={kind === 'group' ? 'on' : ''} onClick={() => setKind('group')}>{t('groups.kind.group')}</button>
          <button type="button" className={kind === 'announcement' ? 'on' : ''} onClick={() => setKind('announcement')}>{t('groups.kind.announcement')}</button>
        </div>
      )}
      {kind === 'announcement' && <p className="small muted">{t('groups.announcementHint')}</p>}
      <div className="field">
        <span className="label">{t('groups.addDepartment')}</span>
        <div className="chips-row">
          {departments.map((d) => <button key={d.id} type="button" className="chip button" onClick={() => addDepartment(d.id)}>+ {d.name}</button>)}
        </div>
      </div>
      <div className="field">
        <span className="label">{t('chat.members', { count: members.length })}</span>
        <div className="card tight scroll-box">
          {colleagues.map((c) => (
            <label key={c.id} className="check">
              <input type="checkbox" checked={members.includes(c.id)} onChange={() => setMembers(members.includes(c.id) ? members.filter((m) => m !== c.id) : [...members, c.id])} />
              <span>{fullName(c)}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="stack">
        <button className="btn">{t('app.save')}</button>
        {group && <button type="button" className="btn danger" onClick={remove}>{t('admin.delete')}</button>}
        <button type="button" className="btn ghost" onClick={onDone}>{t('app.cancel')}</button>
      </div>
    </form>
  );
}
