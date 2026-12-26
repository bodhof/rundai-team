import { expect, it } from 'vitest';
import { formatLoginCode, generateLoginCode } from '../../supabase/functions/_shared/login-code.ts';

it('erzeugt immer genau 8 Ziffern, auch mit führenden Nullen', () => {
  const codes = Array.from({ length: 2000 }, generateLoginCode);
  expect(codes.every((c) => /^\d{8}$/.test(c))).toBe(true);
  expect(new Set(codes).size).toBeGreaterThan(1990);
  expect(codes.some((c) => c.startsWith('0'))).toBe(true);
});

it('gliedert den Code zum Ablesen und schon beim Tippen', () => {
  expect(formatLoginCode('01234567')).toBe('0123 4567');
  expect(formatLoginCode('0123')).toBe('0123');
  expect(formatLoginCode('01234')).toBe('0123 4');
});
