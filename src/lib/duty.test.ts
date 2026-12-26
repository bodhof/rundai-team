import { describe, expect, it } from 'vitest';
import { endsDuty, usesDuty } from './duty';

const onlyDuty = { push_enabled: true, push_only_on_duty: true };
const always = { push_enabled: true, push_only_on_duty: false };

describe('duty switch', () => {
  it('only for people who are notified on duty', () => {
    expect(usesDuty(onlyDuty)).toBe(true);
    expect(usesDuty(always)).toBe(false);
    expect(usesDuty({ ...onlyDuty, push_enabled: false })).toBe(false);
  });
  it('duty ends when the switch disappears', () => {
    expect(endsDuty(onlyDuty, { push_only_on_duty: false })).toBe(true);
    expect(endsDuty(onlyDuty, { push_enabled: false })).toBe(true);
    expect(endsDuty(always, { push_enabled: false })).toBe(false);
    expect(endsDuty(always, { push_only_on_duty: true })).toBe(false);
    expect(endsDuty(onlyDuty, {})).toBe(false);
  });
});
