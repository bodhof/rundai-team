import i18n from '../i18n';

export const locale = () => ({ de: 'de-DE', en: 'en-GB', ar: 'ar' })[i18n.language as 'de'] ?? 'de-DE';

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
  return d.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short', ...(Math.abs(diff) > 300 ? { year: 'numeric' } : {}) });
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
  return new Date(isoDate + 'T12:00:00').toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
}
