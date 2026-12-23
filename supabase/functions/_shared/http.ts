import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type Caller = { userId: string; employeeId: string; role: 'employee' | 'manager' | 'owner' } | { service: true };

// Ist der übergebene Schlüssel ein Server-Schlüssel (service_role oder sb_secret_…)?
// Statt Formate zu vergleichen, probieren wir eine Aktion, die nur Server-Schlüssel dürfen.
async function isServiceKey(token: string): Promise<boolean> {
  if (token === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) return true;
  const looksLikeServiceJwt = (() => {
    try {
      return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role';
    } catch {
      return false;
    }
  })();
  if (!token.startsWith('sb_secret_') && !looksLikeServiceJwt) return false;
  const probe = createClient(Deno.env.get('SUPABASE_URL')!, token, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await probe.auth.admin.listUsers({ page: 1, perPage: 1 });
  return !error;
}

// Findet heraus, wer die Funktion aufruft. Gesperrte Personen werden abgewiesen.
export async function getCaller(req: Request, admin: SupabaseClient): Promise<Caller> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'not_signed_in');
  if (await isServiceKey(token)) return { service: true };

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'not_signed_in');

  const { data: emp } = await admin
    .from('employees')
    .select('id, role, is_active')
    .eq('user_id', data.user.id)
    .maybeSingle();
  if (!emp || !emp.is_active) throw new HttpError(403, 'not_allowed');
  return { userId: data.user.id, employeeId: emp.id, role: emp.role };
}

export function isManagerCaller(c: Caller): boolean {
  return 'service' in c || c.role === 'manager' || c.role === 'owner';
}

export function isOwnerCaller(c: Caller): boolean {
  return 'service' in c || c.role === 'owner';
}

export function serve(handler: (req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    try {
      return await handler(req);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      // Kurze Fehlerbeschreibung mitgeben, damit sich Probleme ohne Server-Protokoll finden lassen
      const detail = (e as { message?: string; code?: string })?.message ?? String(e);
      return json({ error: 'server_error', detail: detail.slice(0, 300) }, 500);
    }
  });
}
