import { useEffect } from 'react';
import { supabase } from './supabase';

const HEARTBEAT_MS = 2 * 60_000;
// Etwas länger als der Abstand zwischen zwei Meldungen, damit „online“ nicht flackert
const ONLINE_MS = 3 * 60_000;

export type PresenceKind = 'unknown' | 'online' | 'recent' | 'earlier';

const hotelDay = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Berlin' });

// "recent" = heute oder gestern (mit Uhrzeit), "earlier" = davor (nur Datum)
export function presenceKind(lastSeen: string | null | undefined, now = new Date()): PresenceKind {
  if (!lastSeen) return 'unknown';
  const seen = new Date(lastSeen);
  if (now.getTime() - seen.getTime() < ONLINE_MS) return 'online';
  const days = Math.round((Date.parse(hotelDay(now)) - Date.parse(hotelDay(seen))) / 86_400_000);
  return days <= 1 ? 'recent' : 'earlier';
}

// Ruft fn sofort, beim Zurückkehren in die App und regelmäßig auf, aber nur solange die App sichtbar ist
export function useWhileVisible(fn: () => void, everyMs = HEARTBEAT_MS) {
  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'visible') fn();
    };
    run();
    const timer = setInterval(run, everyMs);
    document.addEventListener('visibilitychange', run);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', run);
    };
  }, [fn, everyMs]);
}

// Meldet dem Server, dass die App gerade benutzt wird. Ohne Internet passiert einfach nichts.
export function reportOnline() {
  supabase.rpc('touch_last_seen').then(() => undefined, () => undefined);
}
