import type { Employee } from './supabase';

type DutyPrefs = Pick<Employee, 'push_enabled' | 'push_only_on_duty'>;

// Den Schalter „Im Dienst“ braucht nur, wer Benachrichtigungen allein im Dienst bekommen möchte
export const usesDuty = (p: DutyPrefs): boolean => p.push_enabled && p.push_only_on_duty;

// Verschwindet der Schalter durch diese Änderung? Dann muss auch der Dienst enden,
// sonst stünde die Person im Team bis zu 12 Stunden „Im Dienst“ und könnte es nicht ausschalten.
export const endsDuty = (before: DutyPrefs, patch: Partial<DutyPrefs>): boolean =>
  usesDuty(before) && !usesDuty({ ...before, ...patch });
