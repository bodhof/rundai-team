import { describe, expect, it } from 'vitest';
import { batches, paragraphs } from './textParts';

describe('Texte für die Übersetzung aufteilen', () => {
  it('hält die Grenzen je Anfrage ein und verliert nichts', () => {
    const texts = [...Array(90).fill('kurz'), 'x'.repeat(15_000), 'y'.repeat(15_000)];
    const out = batches(texts);
    expect(out.flat()).toEqual(texts);
    for (const b of out) {
      expect(b.length).toBeLessThanOrEqual(50);
      expect(b.join('').length).toBeLessThanOrEqual(20_000);
    }
  });
  it('trennt an Satzenden', () => {
    expect(paragraphs('Eins ist da. Zwei ist da. Drei?', 25)).toEqual(['Eins ist da. Zwei ist da.', 'Drei?']);
    expect(paragraphs('  ')).toEqual([]);
  });
  it('trennt sehr lange Sätze an Leerzeichen', () => {
    const text = Array(500).fill('Wort').join(' ');
    const out = paragraphs(text, 100);
    expect(out.every((p) => p.length <= 100)).toBe(true);
    expect(out.join(' ')).toBe(text);
  });
});
