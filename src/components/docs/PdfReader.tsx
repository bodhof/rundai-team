import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { openPdf, type PDFDocumentProxy } from '../../lib/docs/pdf';
import { ReaderError, type ReaderProps } from './DocReader';
import { Zoomable } from './Zoomable';

export default function PdfReader({ url }: ReaderProps) {
  const { t } = useTranslation();
  const [doc, setDoc] = useState<{ pdf: PDFDocumentProxy; ratio: number } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    setDoc(null);
    setError(false);
    const task = openPdf({ url });
    (async () => {
      const pdf = await task.promise;
      const { width, height } = (await pdf.getPage(1)).getViewport({ scale: 1 });
      if (alive) setDoc({ pdf, ratio: width / height });
    })().catch(() => alive && setError(true));
    return () => {
      alive = false;
      task.destroy();
    };
  }, [url]);

  if (error) return <ReaderError />;
  if (!doc) return <p className="muted">{t('app.loading')}</p>;
  return (
    <Zoomable>
      {Array.from({ length: doc.pdf.numPages }, (_, i) => <PdfPage key={i} pdf={doc.pdf} number={i + 1} ratio={doc.ratio} />)}
    </Zoomable>
  );
}

// Zeichnet eine Seite erst, wenn sie in die Nähe des Bildschirms kommt, und gibt den Speicher danach
// wieder frei. Sonst stürzen iPhones bei langen Dokumenten ab.
function PdfPage({ pdf, number, ratio }: { pdf: PDFDocumentProxy; number: number; ratio: number }) {
  const { t } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [width, setWidth] = useState(0);
  const [realRatio, setRealRatio] = useState(ratio);

  useEffect(() => {
    const el = box.current!;
    const seen = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: '1000px 0px' });
    const size = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    seen.observe(el);
    size.observe(el);
    return () => {
      seen.disconnect();
      size.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!near || !width) return;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    let alive = true;
    const canvas = document.createElement('canvas');
    (async () => {
      const page = await pdf.getPage(number);
      if (!alive) return;
      const base = page.getViewport({ scale: 1 });
      setRealRatio(base.width / base.height);
      // iOS zeichnet Flächen über 16,7 Millionen Bildpunkte nicht mehr
      const wanted = (width * Math.min(window.devicePixelRatio || 1, 2)) / base.width;
      const scale = Math.min(wanted, Math.sqrt(16_000_000 / (base.width * base.height)));
      const viewport = page.getViewport({ scale });
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      task = page.render({ canvas, viewport });
      await task.promise;
      if (alive) box.current?.replaceChildren(canvas);
    })().catch((e) => {
      if (alive) console.error('PDF-Seite', number, e);
    });
    return () => {
      alive = false;
      task?.cancel();
    };
  }, [pdf, number, near, width]);

  // Weit entfernte Seiten leeren
  useEffect(() => {
    if (near) return;
    const canvas = box.current?.querySelector('canvas');
    if (canvas) {
      canvas.width = 0;
      canvas.remove();
    }
  }, [near]);

  return <div ref={box} className="doc-page" style={{ aspectRatio: String(realRatio) }} role="img" aria-label={t('kb.page', { n: number })} />;
}
