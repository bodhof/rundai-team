import i18n, { type Language } from '../i18n';

const LOCALES: Record<Language, string> = { de: 'de-DE', en: 'en-GB', cs: 'cs-CZ', hu: 'hu-HU', sq: 'sq-AL', ar: 'ar' };

const locale = () => {
  const wanted = LOCALES[i18n.language as Language] ?? 'de-DE';
  // Ohne diese Prüfung nähme der Browser für eine ihm unbekannte Sprache seine eigene, z. B. mit „08:00 AM“
  return Intl.DateTimeFormat.supportedLocalesOf(wanted).length ? wanted : 'en-GB';
};

// Chrome kennt keine albanischen Datumsangaben, deshalb stehen die Namen hier
const SQ_DAYS = ['e diel', 'e hënë', 'e martë', 'e mërkurë', 'e enjte', 'e premte', 'e shtunë'];
const SQ_DAYS_SHORT = ['die', 'hën', 'mar', 'mër', 'enj', 'pre', 'sht'];
const SQ_MONTHS = ['janar', 'shkurt', 'mars', 'prill', 'maj', 'qershor', 'korrik', 'gusht', 'shtator', 'tetor', 'nëntor', 'dhjetor'];

function dateText(d: Date, style: 'long' | 'short', withYear = false): string {
  if (i18n.language === 'sq') {
    const month = SQ_MONTHS[d.getMonth()];
    return `${(style === 'long' ? SQ_DAYS : SQ_DAYS_SHORT)[d.getDay()]}, ${d.getDate()} ${style === 'long' ? month : month.slice(0, 3)}${withYear ? ` ${d.getFullYear()}` : ''}`;
  }
  return d.toLocaleDateString(locale(), { weekday: style, day: 'numeric', month: style, ...(withYear ? { year: 'numeric' } : {}) });
}

export const todayISO = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
}

export function formatDay(isoDate: string): string {
  // isoDate: YYYY-MM-DD oder Zeitstempel
  const d = isoDate.length === 10 ? new Date(isoDate + 'T12:00:00') : new Date(isoDate);
  const today = todayISO();
  const day = d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  const diff = Math.round((Date.parse(day) - Date.parse(today)) / 86400000);
  if (diff === 0) return i18n.t('time.today');
  if (diff === 1) return i18n.t('time.tomorrow');
  if (diff === -1) return i18n.t('time.yesterday');
  return dateText(d, 'short', Math.abs(diff) > 300);
}

export function formatListTime(iso: string): string {
  const day = new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });
  return day === todayISO() ? formatTime(iso) : formatDay(iso);
}

export function isOverdue(isoDate: string | null): boolean {
  return !!isoDate && isoDate < todayISO();
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

export function formatLongDate(isoDate: string): string {
  return dateText(new Date(isoDate + 'T12:00:00'), 'long');
}
