import { createClient } from '@supabase/supabase-js';
import type { Language } from '../i18n';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isConfigured = Boolean(url && key);

// Angemeldet bleiben: Die Sitzung wird im Gerät gespeichert und automatisch verlängert.
export const supabase = createClient(url || 'http://localhost:54321', key || 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'rundai.auth' },
});

export type Role = 'employee' | 'manager' | 'owner';

export type Employee = {
  id: string;
  user_id: string | null;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  role: Role;
  language: Language;
  is_active: boolean;
  push_enabled: boolean;
  push_only_on_duty: boolean;
  quiet_hours_enabled: boolean;
  quiet_from: string;
  quiet_to: string;
  onboarded_at: string | null;
  birthday: string | null;
  hire_date: string | null;
  job_title: string;
  phone_visible: boolean;
  birthday_visible: boolean;
  last_seen_visible: boolean;
  access_enabled: boolean;
  login_code_set_at: string | null;
};

export type Department = { id: string; name: string; sort_order: number };

// Ruft eine Server-Funktion auf und liefert den Fehlercode (z. B. "phone_exists") verständlich zurück.
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let code = 'server_error';
    try {
      const ctx = (error as { context?: Response }).context;
      if (ctx) code = (await ctx.json()).error ?? code;
    } catch {
      /* ignorieren */
    }
    throw new Error(code);
  }
  return data as T;
}
