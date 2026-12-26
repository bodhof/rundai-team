// Entscheidet, ob eine Person gerade keine Benachrichtigungen bekommen möchte.
import { isInQuietHours } from './quiet-hours.ts';

export type NotifyPrefs = {
  push_enabled: boolean;
  push_only_on_duty: boolean;
  quiet_hours_enabled: boolean;
  quiet_from: string;
  quiet_to: string;
};

// "Im Dienst" endet von selbst, falls jemand das Ausschalten vergisst
export const isOnDuty = (until: string | null | undefined, now = new Date()): boolean =>
  !!until && new Date(until) > now;

export function isMuted(p: NotifyPrefs, onDuty: boolean, nowMinutes: number): boolean {
  if (!p.push_enabled) return true;
  if (p.push_only_on_duty && !onDuty) return true;
  return p.quiet_hours_enabled && isInQuietHours(p.quiet_from, p.quiet_to, nowMinutes);
}
