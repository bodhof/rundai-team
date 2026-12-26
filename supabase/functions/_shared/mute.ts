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

export type MuteReason = 'off' | 'off_duty' | 'quiet';

// Liefert den Grund oder null, wenn die Person Benachrichtigungen bekommt
export function muteReason(p: NotifyPrefs, onDuty: boolean, nowMinutes: number): MuteReason | null {
  if (!p.push_enabled) return 'off';
  if (p.push_only_on_duty && !onDuty) return 'off_duty';
  if (p.quiet_hours_enabled && isInQuietHours(p.quiet_from, p.quiet_to, nowMinutes)) return 'quiet';
  return null;
}
