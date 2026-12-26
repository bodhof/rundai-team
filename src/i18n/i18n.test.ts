import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../../supabase/functions/_shared/languages.ts';
import ar from './ar';
import cs from './cs';
import de from './de';
import en from './en';
import hu from './hu';
import sq from './sq';

const packs: Record<string, object> = { de, en, cs, hu, sq, ar };

function flat(o: object, prefix = ''): [string, string][] {
  return Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[prefix + k, v] as [string, string]] : flat(v, `${prefix}${k}.`)));
}
const placeholders = (s: string) => [...new Set(s.match(/\{\{\w+\}\}/g) ?? [])].sort();
const source = new Map(flat(de));

// Fehlende Texte meldet schon die Typprüfung. Hier geht es um das, was sie nicht sieht.
describe.each(LANGUAGES.filter((l) => l !== 'de'))('Texte %s', (l) => {
  const texts = flat(packs[l]);
  it('sind nicht leer', () => expect(texts.filter(([, v]) => !v.trim())).toEqual([]));
  it('haben dieselben Platzhalter wie im Deutschen', () => {
    // In der Einzahl darf die Zahl ausgeschrieben sein
    const wrong = texts.filter(([k, v]) => !k.endsWith('_one')
      && placeholders(v).join() !== placeholders(source.get(k.replace(/_few$/, '')) ?? '').join());
    expect(wrong).toEqual([]);
  });
});

it('Tschechisch hat überall die Form für 2 bis 4', () => {
  const keys = new Set(flat(cs).map(([k]) => k));
  // „přiřazení“ und „dnech/týdnech/měsících“ lauten für 2 und 5 gleich
  const same = ['courses.assignmentCount', 'tasks.unit.daily', 'tasks.unit.weekly', 'tasks.unit.monthly'];
  const missing = [...keys].filter((k) => k.endsWith('_one')).map((k) => k.slice(0, -4)).filter((k) => !keys.has(`${k}_few`) && !same.includes(k));
  expect(missing).toEqual([]);
});
