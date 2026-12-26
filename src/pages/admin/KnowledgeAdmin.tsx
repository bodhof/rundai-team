import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase, type Department } from '../../lib/supabase';
import { useAuth } from '../../lib/auth';
import { LANGUAGES } from '../../i18n';
import { deleteDocument, importDocument, loadKnowledge, replaceFile, type Folder, type KbDocument } from '../../lib/knowledge';
import { ACCEPT, ImportError, type ImportErrorCode } from '../../lib/docs/formats';
import { formatDay } from '../../lib/format';
import { Sheet } from '../../components/Sheet';
import { DocBadge } from '../../components/DocBadge';
import { FolderIcon } from '../../components/Icons';

type Job = { key: string; file: File; folderId: string; state: 'waiting' | 'importing' | 'done' | ImportErrorCode };
type Access = { folder_id: string; department_id: string };

export function KnowledgeAdmin() {
  const { t } = useTranslation();
  const { employee } = useAuth();
  const [folders, setFolders] = useState<Folder[] | null>(null);
  const [documents, setDocuments] = useState<KbDocument[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [access, setAccess] = useState<Access[]>([]);
  const [error, setError] = useState(false);
  const [target, setTarget] = useState('');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const [editFolder, setEditFolder] = useState<Folder | 'new' | null>(null);
  const [editDoc, setEditDoc] = useState<KbDocument | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const [k, d, a] = await Promise.all([
        loadKnowledge(),
        supabase.from('departments').select('id, name, sort_order').order('sort_order'),
        supabase.from('kb_folder_departments').select('folder_id, department_id'),
      ]);
      if (d.error || a.error) throw d.error ?? a.error;
      setFolders(k.folders);
      setDocuments(k.documents);
      setDepartments(d.data as Department[]);
      setAccess(a.data as Access[]);
      setTarget((cur) => (k.folders.some((f) => f.id === cur) ? cur : k.folders[0]?.id ?? ''));
    } catch {
      setError(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // Dateien nacheinander importieren, damit große Mengen den Browser nicht überlasten
  const next = jobs.some((j) => j.state === 'importing') ? undefined : jobs.find((j) => j.state === 'waiting');
  useEffect(() => {
    if (!next || !employee) return;
    const set = (state: Job['state']) => setJobs((all) => all.map((j) => (j.key === next.key ? { ...j, state } : j)));
    set('importing');
    importDocument(next.file, next.folderId, employee)
      .then(() => { set('done'); load(); }, (e) => set(e instanceof ImportError ? e.code : 'failed'));
  }, [next, employee, load]);

  function add(files: FileList | null) {
    if (!files?.length || !target) return;
    const added = Array.from(files, (file): Job => ({ key: crypto.randomUUID(), file, folderId: target, state: 'waiting' }));
    // Fertige Zeilen vom letzten Mal ausblenden
    setJobs((all) => [...all.filter((j) => j.state === 'waiting' || j.state === 'importing'), ...added]);
  }

  function drop(e: DragEvent) {
    e.preventDefault();
    setOver(false);
    add(e.dataTransfer.files);
  }

  if (error) return <div className="notice error">{t('app.error')}</div>;
  if (!folders) return <p className="muted">{t('app.loading')}</p>;

  function audience(f: Folder) {
    if (f.all_staff) return t('kb.everyone');
    const names = departments.filter((d) => access.some((a) => a.folder_id === f.id && a.department_id === d.id)).map((d) => d.name);
    return names.join(', ') || t('kb.onlyManagers');
  }

  return (
    <>
      {folders.length === 0 ? <p className="muted">{t('kb.firstFolder')}</p> : (
        <section className={`card drop-zone ${over ? 'over' : ''}`} onDrop={drop}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}>
          <h2>{t('kb.import')}</h2>
          <label className="field">
            <span>{t('kb.into')}</span>
            <select value={target} onChange={(e) => setTarget(e.target.value)}>
              {folders.map((f) => <option key={f.id} value={f.id}>{f.name} ({audience(f)})</option>)}
            </select>
          </label>
          <input ref={picker} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
          <button className="btn" onClick={() => picker.current?.click()}>{t('kb.choose')}</button>
          <p className="small muted center desk-hint">{t('kb.drop')}</p>
          <p className="small muted" style={{ margin: '10px 0 0' }}>{t('kb.formats')}</p>
          {jobs.length > 0 && (
            <ul className="import-jobs" aria-live="polite">
              {jobs.map((j) => (
                <li key={j.key}>
                  <bdi>{j.file.name}</bdi>
                  {j.state === 'done' ? <span className="chip ok">✓ {t('kb.imported')}</span>
                    : j.state === 'waiting' || j.state === 'importing' ? <span className="chip">{t(`kb.${j.state}`)}</span>
                    : <span className="small danger-text">{t(`kb.errors.${j.state}`)}</span>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {folders.map((f) => {
        const docs = documents.filter((d) => d.folder_id === f.id);
        return (
          <section key={f.id} className="list">
            <div className="list-item folder-head" style={{ cursor: 'default' }}>
              <span className="avatar"><FolderIcon /></span>
              <span className="grow">
                <span className="title"><bdi>{f.name}</bdi></span>
                <span className="small muted" style={{ display: 'block' }}>{audience(f)} · {t('kb.count', { count: docs.length })}</span>
              </span>
              <button className="btn ghost small" onClick={() => setEditFolder(f)} aria-label={`${t('kb.editFolder')}: ${f.name}`}>{t('kb.edit')}</button>
            </div>
            {docs.map((d) => (
              <button key={d.id} className="list-item" onClick={() => setEditDoc(d)}>
                <DocBadge kind={d.kind} />
                <span className="grow">
                  <span className="title"><bdi>{d.title}</bdi></span>
                  <span className="small muted" style={{ display: 'block' }}>{t('kb.updated', { date: formatDay(d.updated_at) })}</span>
                </span>
              </button>
            ))}
          </section>
        );
      })}
      <button className="btn secondary" onClick={() => setEditFolder('new')}>+ {t('kb.newFolder')}</button>

      <Sheet open={!!editFolder} onClose={() => setEditFolder(null)}>
        {editFolder && (
          <FolderForm folder={editFolder === 'new' ? null : editFolder} departments={departments}
            selected={access.filter((a) => editFolder !== 'new' && a.folder_id === editFolder.id).map((a) => a.department_id)}
            onCancel={() => setEditFolder(null)}
            onDone={(id) => { setEditFolder(null); if (id) setTarget(id); load(); }} />
        )}
      </Sheet>
      <Sheet open={!!editDoc} onClose={() => setEditDoc(null)}>
        {editDoc && <DocumentForm doc={editDoc} folders={folders} onCancel={() => setEditDoc(null)} onDone={() => { setEditDoc(null); load(); }} />}
      </Sheet>
    </>
  );
}

function FolderForm({ folder, departments, selected, onCancel, onDone }: {
  folder: Folder | null; departments: Department[]; selected: string[]; onCancel: () => void; onDone: (id?: string) => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(folder?.name ?? '');
  const [all, setAll] = useState(folder?.all_staff ?? true);
  const [depts, setDepts] = useState(selected);
  const [error, setError] = useState<'app.error' | 'kb.folderNotEmpty' | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.rpc('save_kb_folder', { p_id: folder?.id ?? null, p_name: name, p_all_staff: all, p_departments: all ? [] : depts });
    setBusy(false);
    if (error) setError('app.error');
    else onDone(data as string);
  }

  async function remove() {
    if (!window.confirm(t('kb.deleteFolderConfirm', { name: folder!.name }))) return;
    const { error } = await supabase.from('kb_folders').delete().eq('id', folder!.id);
    // 23503: Es liegen noch Dokumente im Ordner
    if (error) setError(error.code === '23503' ? 'kb.folderNotEmpty' : 'app.error');
    else onDone();
  }

  return (
    <form onSubmit={save}>
      <h2>{t(folder ? 'kb.editFolder' : 'kb.newFolder')}</h2>
      {error && <div className="notice error">{t(error)}</div>}
      <label className="field">
        <span>{t('kb.folderName')}</span>
        <input type="text" value={name} placeholder={t('kb.folderNameHint')} onChange={(e) => setName(e.target.value)} required />
      </label>
      <div className="field">
        <span className="label">{t('kb.visibleFor')}</span>
        <div className="card tight">
          <label className="check"><input type="radio" name="audience" checked={all} onChange={() => setAll(true)} /><span>{t('kb.everyone')}</span></label>
          <label className="check"><input type="radio" name="audience" checked={!all} onChange={() => setAll(false)} /><span>{t('kb.someDepartments')}</span></label>
          {!all && (
            <div className="sub-checks">
              {departments.map((d) => (
                <label key={d.id} className="check">
                  <input type="checkbox" checked={depts.includes(d.id)}
                    onChange={() => setDepts(depts.includes(d.id) ? depts.filter((x) => x !== d.id) : [...depts, d.id])} />
                  <span>{d.name}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="stack">
        <button className="btn" disabled={busy || !name.trim() || (!all && depts.length === 0)}>{t('app.save')}</button>
        {folder && <button type="button" className="btn danger" onClick={remove}>{t('kb.deleteFolder')}</button>}
        <button type="button" className="btn ghost" onClick={onCancel}>{t('app.cancel')}</button>
      </div>
    </form>
  );
}

function DocumentForm({ doc, folders, onCancel, onDone }: { doc: KbDocument; folders: Folder[]; onCancel: () => void; onDone: () => void }) {
  const { t } = useTranslation();
  const [form, setForm] = useState({ title: doc.title, description: doc.description, folder_id: doc.folder_id, lang: doc.lang });
  const [error, setError] = useState<'app.error' | `kb.errors.${ImportErrorCode}` | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from('kb_documents').update({ ...form, title: form.title.trim() }).eq('id', doc.id);
    setBusy(false);
    if (error) setError('app.error');
    else onDone();
  }

  async function replace(f?: File) {
    if (!f) return;
    setBusy(true);
    setError(null);
    try {
      await replaceFile(doc, f);
      onDone();
    } catch (e) {
      setError(`kb.errors.${e instanceof ImportError ? e.code : 'failed'}`);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!window.confirm(t('kb.deleteDocumentConfirm', { name: doc.title }))) return;
    setBusy(true);
    if (await deleteDocument(doc)) return onDone();
    setBusy(false);
    setError('app.error');
  }

  return (
    <form onSubmit={save}>
      <h2>{t('kb.editDocument')}</h2>
      {error && <div className="notice error">{t(error)}</div>}
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0 }}>
        <label className="field">
          <span>{t('kb.docTitle')}</span>
          <input type="text" dir="auto" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        </label>
        <label className="field">
          <span>{t('kb.description')}</span>
          <textarea rows={2} dir="auto" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </label>
        <div className="row">
          <label className="field">
            <span>{t('kb.folder')}</span>
            <select value={form.folder_id} onChange={(e) => setForm({ ...form, folder_id: e.target.value })}>
              {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span>{t('kb.language')}</span>
            <select value={form.lang} onChange={(e) => setForm({ ...form, lang: e.target.value })}>
              {LANGUAGES.map((l) => <option key={l} value={l}>{t(`lang.${l}`)}</option>)}
            </select>
          </label>
        </div>
        <p className="small muted" dir="auto">{doc.file_name}</p>
        <input ref={file} type="file" accept={ACCEPT} hidden onChange={(e) => { replace(e.target.files?.[0]); e.target.value = ''; }} />
        <div className="stack">
          <button className="btn" disabled={!form.title.trim()}>{busy ? t('app.loading') : t('app.save')}</button>
          <Link className="btn secondary" to={`/wissen/${doc.id}`}>{t('kb.view')}</Link>
          <button type="button" className="btn secondary" onClick={() => file.current?.click()}>{t('kb.replace')}</button>
          <button type="button" className="btn danger" onClick={remove}>{t('kb.deleteDocument')}</button>
          <button type="button" className="btn ghost" onClick={onCancel}>{t('app.cancel')}</button>
        </div>
      </fieldset>
    </form>
  );
}
