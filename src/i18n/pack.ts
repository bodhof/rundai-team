import type { Lang } from '../../supabase/functions/_shared/languages.ts';
import type { Messages } from './de';

// Jede Sprache heißt in der Auswahl so, wie sie sich selbst nennt
export const LANG_NAMES: Record<Lang, string> = {
  de: 'Deutsch', en: 'English', cs: 'Čeština', hu: 'Magyar', sq: 'Shqip', ar: 'العربية',
};

// Alle Texte aus de.ts, dazu die Mehrzahlformen, die manche Sprachen zusätzlich brauchen
// (Tschechisch: 1 člen, 2 členové, 5 členů).
type WithPlurals<T> = { [K in keyof T]: T[K] extends string ? string : WithPlurals<T[K]> } & {
  [K in keyof T as K extends `${infer Base}_one` ? `${Base}_few` : never]?: string;
};
export type Pack = WithPlurals<Messages>;
