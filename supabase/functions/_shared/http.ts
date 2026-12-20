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

// Findet heraus, wer die Funktion aufruft. Gesperrte Personen werden abgewiesen.
export async function getCaller(req: Request, admin: SupabaseClient): Promise<Caller> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'not_signed_in');
  if (token === Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) return { service: true };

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
      return json({ error: 'server_error' }, 500);
    }
  });
}
