// Prüft, ob gerade Ruhezeit ist. Zeiten im Format "HH:MM" oder "HH:MM:SS".
// Ruhezeiten dürfen über Mitternacht gehen (z. B. 21:00 bis 07:00).

export function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function isInQuietHours(from: string, to: string, nowMinutes: number): boolean {
  const f = toMinutes(from);
  const t = toMinutes(to);
  if (f === t) return false;
  if (f < t) return nowMinutes >= f && nowMinutes < t;
  return nowMinutes >= f || nowMinutes < t;
}

// Aktuelle Uhrzeit in Minuten in der Zeitzone des Hotels.
export function minutesNowIn(timeZone = 'Europe/Berlin', date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}
