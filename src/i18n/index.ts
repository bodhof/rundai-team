import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import de from './de';
import en from './en';
import ar from './ar';
import cs from './cs';
import hu from './hu';
import sq from './sq';
import { isLang, type Lang } from '../../supabase/functions/_shared/languages.ts';

export { LANGUAGES } from '../../supabase/functions/_shared/languages.ts';
export type Language = Lang;
export const RTL_LANGUAGES: Language[] = ['ar'];

const STORAGE_KEY = 'rundai.lang';

function initialLanguage(): Language {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (isLang(stored)) return stored;
  const nav = navigator.language.slice(0, 2);
  return isLang(nav) ? nav : 'de';
}

function applyDirection(lng: string) {
  const dir = RTL_LANGUAGES.includes(lng as Language) ? 'rtl' : 'ltr';
  document.documentElement.lang = lng;
  document.documentElement.dir = dir;
}

export const resources: Record<Language, { translation: object }> = {
  de: { translation: de }, en: { translation: en }, cs: { translation: cs }, hu: { translation: hu }, sq: { translation: sq }, ar: { translation: ar },
};

i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage(),
  fallbackLng: 'de',
  interpolation: { escapeValue: false },
});

applyDirection(i18n.language);
i18n.on('languageChanged', (lng) => {
  localStorage.setItem(STORAGE_KEY, lng);
  applyDirection(lng);
});

export default i18n;
