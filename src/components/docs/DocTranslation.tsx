import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../../lib/supabase';
import type { DocKind } from '../../lib/docs/formats';
import { requestTranslations } from '../../lib/translate';
import { paragraphs } from '../../lib/textParts';

// So viele Absätze auf einmal. Lange Dokumente werden stückweise übersetzt, das schont das DeepL-Kontingent.
const STEP = 12;

// Knopf „Dokument übersetzen“. Übersetzt wird der Text, der beim Import für die Suche gelesen wurde.
export function DocTranslation({ documentId, kind, children }: { documentId: string; kind: DocKind; children: ReactNode }) {
  const { t, i18n } = useTranslation();
  const [parts, setParts] = useState<string[] | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'app.error' | 'content.failed' | 'content.docNoText' | null>(null);
  if (kind === 'image' || kind === 'video') return <>{children}</>;

  async function more() {
    setBusy(true);
    setError(await translateNext());
    setBusy(false);
  }

  async function translateNext(): Promise<typeof error> {
    let all = parts;
    if (!all) {
      const { data, error } = await supabase.from('kb_documents').select('search_text').eq('id', documentId).single();
      if (error) return 'app.error';
      all = paragraphs(data.search_text);
      setParts(all);
    }
    if (!all.length) return 'content.docNoText';
    const next = await requestTranslations(all.slice(done.length, done.length + STEP), i18n.language);
    // Nur bis zur ersten Lücke übernehmen, damit kein Absatz unbemerkt fehlt
    const gap = next.indexOf(null);
    const usable = (gap < 0 ? next : next.slice(0, gap)) as string[];
    if (usable.length) {
      setDone([...done, ...usable]);
      setOpen(true);
    }
    return gap < 0 ? null : 'content.failed';
  }

  const hasMore = !!parts && done.length < parts.length;
  return (
    <>
      <p>
        {open
          ? <button className="btn secondary small" onClick={() => setOpen(false)}>{t('content.docOriginal')}</button>
          : <button className="btn secondary small" disabled={busy} onClick={() => (done.length ? setOpen(true) : more())}>{busy ? t('content.translating') : t('content.doc')}</button>}
      </p>
      {error && <div className="notice info" role="status">{t(error)}</div>}
      {open ? (
        <div className="card">
          <p className="small muted">{t('content.docHint')}</p>
          {done.map((text, i) => <p key={i} dir="auto">{text}</p>)}
          {hasMore && <button className="btn secondary" disabled={busy} onClick={more}>{busy ? t('content.translating') : t('content.docMore')}</button>}
        </div>
      ) : children}
    </>
  );
}
