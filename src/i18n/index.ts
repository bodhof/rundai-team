import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import de from './de';
import en from './en';
import ar from './ar';

export const LANGUAGES = ['de', 'en', 'ar'] as const;
export type Language = (typeof LANGUAGES)[number];
export const RTL_LANGUAGES: Language[] = ['ar'];

const STORAGE_KEY = 'rundai.lang';

function initialLanguage(): Language {
  const stored = localStorage.getItem(STORAGE_KEY) as Language | null;
  if (stored && LANGUAGES.includes(stored)) return stored;
  const nav = navigator.language.slice(0, 2) as Language;
  return LANGUAGES.includes(nav) ? nav : 'de';
}

function applyDirection(lng: string) {
  const dir = RTL_LANGUAGES.includes(lng as Language) ? 'rtl' : 'ltr';
  document.documentElement.lang = lng;
  document.documentElement.dir = dir;
}

i18n.use(initReactI18next).init({
  resources: { de: { translation: de }, en: { translation: en }, ar: { translation: ar } },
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
