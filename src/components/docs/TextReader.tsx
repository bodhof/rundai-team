import { useTranslation } from 'react-i18next';
import { decodeText } from '../../lib/docs/text';
import { ReaderError, type ReaderProps } from './DocReader';
import { useFileData } from './useFileData';

export default function TextReader({ url, fileName }: ReaderProps) {
  const { t } = useTranslation();
  const doc = useFileData(url, fileName, decodeText);
  if (doc.state === 'loading') return <p className="muted">{t('app.loading')}</p>;
  if (doc.state === 'error') return <ReaderError />;
  return <article className="card doc-text plain" dir="auto">{doc.value}</article>;
}
