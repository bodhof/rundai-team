import { useTranslation } from 'react-i18next';
import { LANGUAGES, type Language } from '../i18n';

export function LanguagePicker({ value, onChange }: { value?: Language; onChange?: (l: Language) => void }) {
  const { t, i18n } = useTranslation();
  const current = value ?? (i18n.language as Language);
  return (
    <div className="segmented languages" role="radiogroup" aria-label={t('lang.choose')}>
      {LANGUAGES.map((l) => (
        <button
          key={l}
          type="button"
          role="radio"
          aria-checked={current === l}
          className={current === l ? 'on' : ''}
          lang={l}
          onClick={() => (onChange ? onChange(l) : i18n.changeLanguage(l))}
        >
          {t(`lang.${l}`)}
        </button>
      ))}
    </div>
  );
}
