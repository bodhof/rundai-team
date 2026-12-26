import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../lib/auth';
import { loadKnowledge, type Folder, type KbDocument } from '../../lib/knowledge';
import { formatDay } from '../../lib/format';
import { Translated } from '../../components/Translated';
import { SearchBox, SearchResults, useSearchQuery } from '../../components/Search';
import { DocBadge } from '../../components/DocBadge';
import { BackIcon, BookIcon, FolderIcon } from '../../components/Icons';

export function Knowledge() {
  const { folderId } = useParams<{ folderId: string }>();
  const { t } = useTranslation();
  const { isManager } = useAuth();
  const [data, setData] = useState<{ folders: Folder[]; documents: KbDocument[] } | null>(null);
  const [error, setError] = useState(false);
  const { query, setQuery } = useSearchQuery();

  useEffect(() => {
    loadKnowledge().then(setData, () => setError(true));
  }, []);

  const folderName = useMemo(() => new Map(data?.folders.map((f) => [f.id, f.name])), [data]);

  if (error) return <div className="notice error">{t('app.error')}</div>;
  if (!data) return <p className="muted">{t('app.loading')}</p>;

  const { folders, documents } = data;
  const inFolder = documents.filter((d) => d.folder_id === folderId);
  const latest = [...documents].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5);

  return (
    <>
      <div className="page-head">
        {folderId && <Link to="/wissen" className="icon-btn" aria-label={t('app.back')}><BackIcon /></Link>}
        <h1>{folderId ? folderName.get(folderId) ?? t('kb.title') : t('kb.title')}</h1>
        {isManager && <Link to="/verwaltung/wissen" className="btn secondary small">{t('kb.manage')}</Link>}
      </div>
      {!folderId && (query || documents.length > 0) && <SearchBox query={query} onQuery={setQuery} label={t('kb.search')} />}

      {query && !folderId ? (
        <SearchResults query={query} areas={['documents']} />
      ) : folderId ? (
        inFolder.length ? <div className="list">{inFolder.map((d) => <DocRow key={d.id} doc={d} />)}</div> : <Empty />
      ) : documents.length === 0 ? <Empty /> : (
        <>
          <h3 className="section-label">{t('kb.folders')}</h3>
          <div className="people-grid">
            {folders.map((f) => (
              <Link key={f.id} to={`/wissen/ordner/${f.id}`} className="person folder">
                <span className="avatar"><FolderIcon /></span>
                <span className="grow">
                  <span className="title ellipsis"><bdi>{f.name}</bdi></span>
                  <span className="small muted">{t('kb.count', { count: documents.filter((d) => d.folder_id === f.id).length })}</span>
                </span>
              </Link>
            ))}
          </div>
          <h3 className="section-label">{t('kb.latest')}</h3>
          <div className="list">{latest.map((d) => <DocRow key={d.id} doc={d} sub={folderName.get(d.folder_id)} />)}</div>
        </>
      )}
    </>
  );
}

function Empty() {
  const { t } = useTranslation();
  return <div className="card empty"><BookIcon /><p className="muted">{t('kb.empty')}</p></div>;
}

function DocRow({ doc, sub }: { doc: KbDocument; sub?: string }) {
  const { t } = useTranslation();
  return (
    <Link to={`/wissen/${doc.id}`} className="list-item">
      <DocBadge kind={doc.kind} />
      <span className="grow">
        <Translated text={doc.title} lang={doc.lang} as="div" className="title" inList />
        {sub ? <span className="small muted clamp"><bdi>{sub}</bdi></span>
          : doc.description ? <Translated text={doc.description} lang={doc.lang} as="div" className="small muted clamp" inList />
          : <span className="small muted">{t('kb.updated', { date: formatDay(doc.updated_at) })}</span>}
      </span>
    </Link>
  );
}
