import { useTranslation } from 'react-i18next';
import { readDocx } from '../../lib/docs/word';
import { ReaderError, type ReaderProps } from './DocReader';
import { useFileData } from './useFileData';

export default function WordReader({ url, fileName }: ReaderProps) {
  const { t } = useTranslation();
  const doc = useFileData(url, fileName, readDocx);
  if (doc.state === 'loading') return <p className="muted">{t('app.loading')}</p>;
  if (doc.state === 'error') return <ReaderError />;
  // readDocx liefert bereits bereinigtes HTML (DOMPurify)
  return <article className="card doc-text" dir="auto" dangerouslySetInnerHTML={{ __html: doc.value }} />;
}
