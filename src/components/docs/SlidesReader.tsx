import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PptxViewer, RECOMMENDED_ZIP_LIMITS } from '@aiden0z/pptx-renderer';
import { ReaderError, type ReaderProps } from './DocReader';
import { Zoomable } from './Zoomable';

export default function SlidesReader({ url }: ReaderProps) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    const abort = new AbortController();
    let viewer: PptxViewer | null = null;
    setState('loading');
    (async () => {
      const res = await fetch(url, { signal: abort.signal });
      if (!res.ok) throw new Error(String(res.status));
      viewer = await PptxViewer.open(await res.arrayBuffer(), box.current!, {
        zipLimits: RECOMMENDED_ZIP_LIMITS,
        lazySlides: true,
        lazyMedia: true,
        pdfjs: false,
        listOptions: { windowed: true, initialSlides: 3 },
        signal: abort.signal,
      });
      if (abort.signal.aborted) viewer.destroy();
      else setState('ready');
    })().catch(() => {
      if (!abort.signal.aborted) setState('error');
    });
    return () => {
      abort.abort();
      viewer?.destroy();
    };
  }, [url]);

  if (state === 'error') return <ReaderError />;
  return (
    <>
      {state === 'loading' && <p className="muted">{t('app.loading')}</p>}
      <Zoomable><div ref={box} className="doc-slides" /></Zoomable>
    </>
  );
}
