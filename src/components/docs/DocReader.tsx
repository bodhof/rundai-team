import { Component, Suspense, lazy, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { DocKind } from '../../lib/docs/formats';

// Die Anzeige je Format wird erst geladen, wenn jemand ein solches Dokument öffnet
const readers = {
  pdf: lazy(() => import('./PdfReader')),
  word: lazy(() => import('./WordReader')),
  excel: lazy(() => import('./SheetReader')),
  powerpoint: lazy(() => import('./SlidesReader')),
  text: lazy(() => import('./TextReader')),
};

export type ReaderProps = { url: string; fileName: string };

// Zeigt ein Dokument direkt in der App
export function DocReader({ kind, url, fileName }: ReaderProps & { kind: DocKind }) {
  const { t } = useTranslation();
  if (kind === 'image') return <img src={url} alt="" className="doc-image" />;
  if (kind === 'video') return <video src={url} controls playsInline className="doc-video" />;
  const Reader = readers[kind];
  return (
    <ReaderBoundary>
      <Suspense fallback={<p className="muted">{t('app.loading')}</p>}>
        <Reader url={url} fileName={fileName} />
      </Suspense>
    </ReaderBoundary>
  );
}

// Fängt auch den Fall ab, dass nach einer neuen App-Version alte Programmteile nicht mehr da sind
class ReaderBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <ReaderError /> : this.props.children;
  }
}

export function ReaderError() {
  const { t } = useTranslation();
  return (
    <div className="notice error">
      {t('kb.loadFailed')}
      <button className="btn secondary small" style={{ marginTop: 10, display: 'flex' }} onClick={() => window.location.reload()}>{t('kb.reload')}</button>
    </div>
  );
}
