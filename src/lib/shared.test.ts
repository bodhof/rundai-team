import { describe, expect, it } from 'vitest';
import { normalizePhone } from '../../supabase/functions/_shared/phone.ts';
import { isOnDuty, muteReason } from '../../supabase/functions/_shared/mute.ts';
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

describe('notification settings', () => {
  const always = { push_enabled: true, push_only_on_duty: false, quiet_hours_enabled: false, quiet_from: '21:00', quiet_to: '07:00' };
  const onlyDuty = { ...always, push_only_on_duty: true };
  const noon = toMinutes('12:00');
  it('always: duty does not matter', () => expect(muteReason(always, false, noon)).toBeNull());
  it('only on duty', () => {
    expect(muteReason(onlyDuty, false, noon)).toBe('off_duty');
    expect(muteReason(onlyDuty, true, noon)).toBeNull();
  });
  it('switched off or quiet hours win over duty', () => {
    expect(muteReason({ ...onlyDuty, push_enabled: false }, true, noon)).toBe('off');
    expect(muteReason({ ...onlyDuty, quiet_hours_enabled: true }, true, toMinutes('23:00'))).toBe('quiet');
  });
  it('duty ends by itself', () => {
    const now = new Date('2026-12-26T12:00:00Z');
    expect(isOnDuty('2026-12-26T12:01:00Z', now)).toBe(true);
    expect(isOnDuty('2026-12-26T11:59:00Z', now)).toBe(false);
    expect(isOnDuty(null, now)).toBe(false);
  });
});
