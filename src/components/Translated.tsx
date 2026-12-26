import type { MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useContentTranslation, type ContentTranslation } from '../lib/translate';

// Zeigt einen Text in der eigenen Sprache. Mit einem Tipp lässt sich das Original anzeigen.
// inList: in Listen steht kein Knopf „Übersetzen“, den gibt es nach dem Öffnen des Eintrags.
// offer: Knopf auch dann anbieten, wenn der Text laut Profil des Absenders schon in der eigenen Sprache ist.
export function Translated({ text, lang, as = 'span', className, inList = false, offer = false }: {
  text: string; lang?: string | null; as?: 'span' | 'p' | 'div'; className?: string; inList?: boolean; offer?: boolean;
}) {
  const tr = useContentTranslation([text], lang);
  const Tag = as;
  return (
    <Tag className={className}>
      <span dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{tr.show(text)}</span>
      {(!inList || tr.translated) && <TranslateToggle tr={tr} offer={offer} />}
    </Tag>
  );
}

// Knopf zu einem oder mehreren Texten: „Übersetzen“, danach Wechsel zwischen Original und Übersetzung
export function TranslateToggle({ tr, offer = false }: { tr: ContentTranslation; offer?: boolean }) {
  const { t } = useTranslation();
  const tap = (action: () => void) => (e: MouseEvent) => {
    // Der Knopf steht oft in einer Zeile, die selbst antippbar ist
    e.preventDefault();
    e.stopPropagation();
    action();
  };
  if (tr.status === 'loading') return tr.requested ? <span className="tr-toggle">{t('content.translating')}</span> : null;
  return (
    <>
      {tr.translated && (
        <button type="button" className="tr-toggle" onClick={tap(() => tr.setOriginal(!tr.original))}>
          {tr.original ? t('content.showTranslation') : t('content.translated')}
        </button>
      )}
      {!tr.complete && (tr.foreign || offer) && (
        <button type="button" className="tr-toggle" onClick={tap(tr.request)}>{t('content.translate')}</button>
      )}
      {tr.requested && tr.status === 'failed' && <span className="small muted" role="status"> {t('content.failed')}</span>}
      {tr.requested && tr.complete && !tr.translated && <span className="small muted" role="status"> {t('content.same')}</span>}
    </>
  );
}
