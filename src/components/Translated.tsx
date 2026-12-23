import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAutoTranslate } from '../lib/translate';

// Zeigt einen Text in der eigenen Sprache. Mit einem Tipp lässt sich das Original anzeigen.
export function Translated({ text, lang, as = 'span', className }: { text: string; lang?: string | null; as?: 'span' | 'p' | 'div'; className?: string }) {
  const { t } = useTranslation();
  const translated = useAutoTranslate(text, lang);
  const [original, setOriginal] = useState(false);
  const Tag = as;
  const shown = translated && !original ? translated : text;
  return (
    <Tag className={className}>
      <span dir="auto" style={{ whiteSpace: 'pre-wrap' }}>{shown}</span>
      {translated && (
        <button type="button" className="tr-toggle" onClick={(e) => { e.stopPropagation(); setOriginal(!original); }}>
          {original ? t('content.showTranslation') : t('content.translated')}
        </button>
      )}
    </Tag>
  );
}
