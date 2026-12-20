import { describe, expect, it } from 'vitest';
import { normalizePhone } from '../../supabase/functions/_shared/phone.ts';
import { isInQuietHours, minutesNowIn, toMinutes } from '../../supabase/functions/_shared/quiet-hours.ts';

describe('normalizePhone', () => {
  it.each([
    ['0170 1234567', '+491701234567'],
    ['+49 (0)170 123-4567', '+491701234567'],
    ['+490170 1234567', '+491701234567'],
    ['0049 170 1234567', '+491701234567'],
    ['+43 664 1234567', '+436641234567'],
    ['+963 944 123 456', '+963944123456'],
    ['491701234567', '+491701234567'],
  ])('%s → %s', (input, out) => expect(normalizePhone(input)).toBe(out));

  it.each(['', 'abc', '123', '+49 abc'])('rejects %s', (input) => expect(normalizePhone(input)).toBeNull());
});

describe('quiet hours', () => {
  it('over midnight', () => {
    expect(isInQuietHours('21:00', '07:00', toMinutes('23:30'))).toBe(true);
    expect(isInQuietHours('21:00', '07:00', toMinutes('06:59'))).toBe(true);
    expect(isInQuietHours('21:00', '07:00', toMinutes('07:00'))).toBe(false);
    expect(isInQuietHours('21:00:00', '07:00:00', toMinutes('12:00'))).toBe(false);
  });
  it('same day', () => {
    expect(isInQuietHours('13:00', '15:00', toMinutes('14:00'))).toBe(true);
    expect(isInQuietHours('13:00', '15:00', toMinutes('15:00'))).toBe(false);
  });
  it('equal start and end means off', () => {
    expect(isInQuietHours('08:00', '08:00', toMinutes('08:00'))).toBe(false);
  });
  it('berlin time', () => {
    expect(minutesNowIn('Europe/Berlin', new Date('2026-12-20T12:30:00Z'))).toBe(13 * 60 + 30);
    expect(minutesNowIn('Europe/Berlin', new Date('2026-07-20T12:30:00Z'))).toBe(14 * 60 + 30);
  });
});
