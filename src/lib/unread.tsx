import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { supabase } from './supabase';
import { loadChannels } from './chat';
import { useAuth } from './auth';

// Anzahl ungelesener Chatnachrichten für das Menü und das App-Symbol
const Ctx = createContext<{ unread: number; refresh: () => void }>({ unread: 0, refresh: () => undefined });

export function UnreadProvider({ children }: { children: ReactNode }) {
  const { employee } = useAuth();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    loadChannels()
      .then((rows) => setUnread(rows.filter((r) => !r.muted).reduce((n, r) => n + Number(r.unread), 0)))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!employee) return;
    refresh();
    const ch = supabase
      .channel('unread')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => setTimeout(refresh, 300))
      .subscribe();
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      supabase.removeChannel(ch);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [employee, refresh]);

  useEffect(() => {
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (unread > 0) nav.setAppBadge?.(unread).catch(() => undefined);
    else nav.clearAppBadge?.().catch(() => undefined);
  }, [unread]);

  return <Ctx.Provider value={{ unread, refresh }}>{children}</Ctx.Provider>;
}

export const useUnread = () => useContext(Ctx);
