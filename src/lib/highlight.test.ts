import { describe, expect, it } from 'vitest';
import { highlight } from './highlight';

const hits = (text: string, query: string) => highlight(text, query).filter((p) => p.hit).map((p) => p.text);

describe('highlight', () => {
  it('findet Wörter ohne Rücksicht auf Akzente und Großschreibung', () => {
    expect(hits('Der Schlüssel zur Küche', 'kuche SCHLÜSSEL')).toEqual(['Schlüssel', 'Küche']);
    expect(hits('Příští směna', 'pristi')).toEqual(['Příští']);
  });
  it('behandelt ß und ss gleich', () => {
    expect(hits('Bahnhofstraße 5', 'strasse')).toEqual(['straße']);
    expect(hits('Bahnhofstrasse 5', 'straße')).toEqual(['strasse']);
  });
  it('findet arabische Wörter mit anderer Schreibweise', () => {
    expect(hits('مفتاح الغرفة', 'الغرفه')).toEqual(['الغرفة']);
  });
  it('gibt den Text vollständig zurück', () => {
    const text = 'Heute 🎉 frei, morgen Frühdienst';
    expect(highlight(text, 'fr').map((p) => p.text).join('')).toBe(text);
    expect(highlight(text, '')).toEqual([{ text, hit: false }]);
  });
});
