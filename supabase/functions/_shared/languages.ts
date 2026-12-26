// Die Sprachen der App. Einzige Liste dafür, von App und Server-Funktionen gemeinsam genutzt.
// Neue Sprache: hier eintragen, dann zeigt "npm run build", wo noch Texte fehlen. Dazu in einer Migration
// die Prüfung employees_language_check erweitern.
export const LANGUAGES = ['de', 'en', 'cs', 'hu', 'sq', 'ar'] as const;
export type Lang = (typeof LANGUAGES)[number];

export const isLang = (v: unknown): v is Lang => (LANGUAGES as readonly unknown[]).includes(v);
