// Felder aus Connecteam erkennen: Geburtstag, Eintrittsdatum, Funktion.
// Connecteam liefert diese als frei benannte "custom fields", deshalb wird nach Typ und Namen gesucht.

import { isLang, type Lang } from './languages.ts';

export type CtCustomField = { name: string; type: string; value: unknown };

const BIRTHDAY = /geburt|birth/i;
const HIRE = /eintritt|einstell|start|beginn|hire|employ|anstell|seit/i;
const TITLE = /funktion|position|titel|title|job|stelle|beruf|rolle im/i;

// Wandelt die üblichen Datumsformate in JJJJ-MM-TT um (sonst null)
export function parseDate(v: unknown): string | null {
  if (v == null || v === '') return null;
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return parseDate(o.value ?? o.date ?? o.timestamp ?? null);
  }
  if (typeof v === 'number') {
    const ms = v > 1e11 ? v : v * 1000; // Sekunden oder Millisekunden
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  const s = String(v).trim();
  if (/^\d{9,13}$/.test(s)) return parseDate(Number(s));
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return valid(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (m) {
    // 31.12.1990 (deutsch) oder 12/31/1990 (amerikanisch, nur wenn eindeutig)
    const a = +m[1], b = +m[2];
    if (s.includes('/') && a <= 12 && b > 12) return valid(+m[3], a, b);
    return valid(+m[3], b, a);
  }
  return null;
}

function valid(y: number, mo: number, d: number): string | null {
  if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCMonth() !== mo - 1) return null;
  return date.toISOString().slice(0, 10);
}

function text(v: unknown): string {
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join(', ');
  if (v && typeof v === 'object') return text((v as { value?: unknown }).value ?? '');
  return v == null ? '' : String(v).trim();
}

export function extractProfile(fields: CtCustomField[] = []) {
  const birthdayField = fields.find((f) => f.type === 'birthday') ?? fields.find((f) => BIRTHDAY.test(f.name));
  const hireField = fields.find((f) => f !== birthdayField && f.type === 'date' && HIRE.test(f.name))
    ?? fields.find((f) => f !== birthdayField && HIRE.test(f.name) && parseDate(f.value));
  const titleField = fields.find((f) => (f.type === 'str' || f.type === 'dropdown') && TITLE.test(f.name));
  return {
    birthday: birthdayField ? parseDate(birthdayField.value) : null,
    hire_date: hireField ? parseDate(hireField.value) : null,
    job_title: titleField ? text(titleField.value).slice(0, 80) : '',
    used: { birthday: birthdayField?.name ?? null, hire_date: hireField?.name ?? null, job_title: titleField?.name ?? null },
  };
}

export function mapLanguage(locale?: string | null): Lang {
  const l = (locale ?? '').toLowerCase();
  if (!l) return 'de';
  const code = l.split(/[-_]/)[0];
  return isLang(code) ? code : 'en';
}
