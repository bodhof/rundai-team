import { describe, expect, it } from 'vitest';
import { extractProfile, mapLanguage, parseDate } from '../../supabase/functions/_shared/ctfields.ts';

describe('Connecteam-Felder', () => {
  it('liest verschiedene Datumsformate', () => {
    expect(parseDate('1990-05-17')).toBe('1990-05-17');
    expect(parseDate('17.05.1990')).toBe('1990-05-17');
    expect(parseDate('05/17/1990')).toBe('1990-05-17');
    expect(parseDate(642902400)).toBe('1990-05-17');
    expect(parseDate('31.02.1990')).toBeNull();
    expect(parseDate('')).toBeNull();
  });
  it('findet Geburtstag, Eintritt und Funktion', () => {
    const p = extractProfile([
      { name: 'Birthday', type: 'birthday', value: '1990-05-17' },
      { name: 'Eintrittsdatum', type: 'date', value: '01.04.2021' },
      { name: 'Abteilung', type: 'dropdown', value: [{ id: 1, value: 'Küche' }] },
      { name: 'Position', type: 'str', value: 'Souschef' },
    ]);
    expect(p).toMatchObject({ birthday: '1990-05-17', hire_date: '2021-04-01', job_title: 'Souschef' });
  });
  it('Sprache', () => {
    expect(mapLanguage('ar-SA')).toBe('ar');
    expect(mapLanguage('de')).toBe('de');
    expect(mapLanguage('cs-CZ')).toBe('cs');
    expect(mapLanguage('hu_HU')).toBe('hu');
    expect(mapLanguage('sq-XK')).toBe('sq');
    expect(mapLanguage('ro')).toBe('en');
    expect(mapLanguage(null)).toBe('de');
  });
});
