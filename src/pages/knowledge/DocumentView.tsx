import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import { signedUrl } from '../../lib/storage';
import { DOC_FIELDS, type KbDocument } from '../../lib/knowledge';
import { useBack } from '../../lib/useBack';
import { formatDay } from '../../lib/format';
import { Translated } from '../../components/Translated';
import { DocReader } from '../../components/docs/DocReader';
import { DocTranslation } from '../../components/docs/DocTranslation';
import { BackIcon } from '../../components/Icons';

type Doc = KbDocument & { kb_folders: { name: string } | null };

export function DocumentView() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const [doc, setDoc] = useState<Doc | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<'kb.notFound' | 'app.error' | null>(null);

  const back = useBack(doc ? `/wissen/ordner/${doc.folder_id}` : '/wissen');

  useEffect(() => {
    let alive = true;
    setDoc(null);
    setUrl(null);
    setError(null);
    (async () => {
      const { data, error } = await supabase.from('kb_documents').select(`${DOC_FIELDS}, kb_folders(name)`).eq('id', id!).maybeSingle();
      if (!alive) return;
      if (error || !data) return setError(error && error.code !== '22P02' ? 'app.error' : 'kb.notFound');
      const d = data as unknown as Doc;
      setDoc(d);
      const link = await signedUrl('knowledge', d.file_path);
      if (!alive) return;
      if (link) setUrl(link);
      else setError('app.error');
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  return (
    <>
      <div className="page-head">
        <Link to={back} className="icon-btn" aria-label={t('app.back')}><BackIcon /></Link>
        {doc && <h1><Translated text={doc.title} lang={doc.lang} /></h1>}
      </div>
      {error && <div className="notice error">{t(error)}</div>}
      {!doc && !error && <p className="muted">{t('app.loading')}</p>}
      {doc && (
        <>
          {doc.description && <Translated text={doc.description} lang={doc.lang} as="p" />}
          <p className="small muted">{[doc.kb_folders?.name, t('kb.updated', { date: formatDay(doc.updated_at) })].filter(Boolean).join(' · ')}</p>
          {url && (
            <DocTranslation key={doc.id + i18n.language} documentId={doc.id} kind={doc.kind}>
              <DocReader kind={doc.kind} url={url} fileName={doc.file_name} />
            </DocTranslation>
          )}
          {url && (
            <p className="center"><a className="file-link small" href={`${url}&download=${encodeURIComponent(doc.file_name)}`}>{t('kb.download')}</a></p>
          )}
        </>
      )}
    </>
  );
}
