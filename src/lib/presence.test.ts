import { describe, expect, it } from 'vitest';
import { presenceKind } from './presence';

const now = new Date('2026-12-26T10:00:00+01:00');

describe('presenceKind', () => {
  it.each([
    [null, 'unknown'],
    [undefined, 'unknown'],
    ['2026-12-26T09:58:00+01:00', 'online'],
    ['2026-12-26T10:00:30+01:00', 'online'], // Uhr des Handys geht etwas nach
    ['2026-12-26T09:55:00+01:00', 'recent'],
    ['2026-12-26T00:05:00+01:00', 'recent'],
    ['2026-12-25T00:05:00+01:00', 'recent'], // gestern
    ['2026-12-24T23:55:00+01:00', 'earlier'],
  ])('%s → %s', (iso, kind) => expect(presenceKind(iso, now)).toBe(kind));
});
