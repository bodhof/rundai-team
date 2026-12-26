// Anmeldung mit Handynummer und festem Code, falls keine SMS ankommt.
// Ohne Anmeldung erreichbar. Prüfung und Sperre nach Fehlversuchen liegen in der Datenbank (check_login_code).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { adminClient, HttpError, json, serve } from '../_shared/http.ts';
import { LOGIN_CODE_LENGTH } from '../_shared/login-code.ts';
import { normalizePhone } from '../_shared/phone.ts';

// Supabase stellt Sitzungen nur über SMS, Passwort oder E-Mail-Link aus. Wir erzeugen einen E-Mail-Link
// und lösen ihn sofort selbst ein. Es wird nichts verschickt, die Adresse gibt es nicht (.invalid).
async function createSession(admin: SupabaseClient, userId: string) {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error) throw error;
  let email = data.user.email;
  if (!email) {
    email = `${userId}@login.invalid`;
    const { error: mailErr } = await admin.auth.admin.updateUserById(userId, { email, email_confirm: true });
    if (mailErr) throw mailErr;
  }
  const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (linkErr) throw linkErr;
  // Eigener Client, damit die Sitzung der Person nicht am Server-Client hängen bleibt
  const { data: verified, error: verifyErr } = await adminClient().auth.verifyOtp({
    type: 'magiclink',
    token_hash: link.properties.hashed_token,
  });
  if (verifyErr?.code === 'user_banned') throw new HttpError(403, 'not_released');
  if (verifyErr) throw verifyErr;
  return verified.session!;
}

serve(async (req) => {
  const body = await req.json().catch(() => null);
  const phone = normalizePhone(String(body?.phone ?? ''));
  const code = String(body?.code ?? '').replace(/\s/g, '');
  if (!phone) throw new HttpError(400, 'phone_invalid');
  if (!new RegExp(`^\\d{${LOGIN_CODE_LENGTH}}$`).test(code)) throw new HttpError(401, 'wrong');

  const admin = adminClient();
  const { data, error } = await admin.rpc('check_login_code', { p_phone: phone, p_code: code }).single();
  if (error) throw error;
  const { status, user_id } = data as { status: string; user_id: string };
  if (status === 'locked') throw new HttpError(429, 'locked');
  if (status === 'not_released') throw new HttpError(403, 'not_released');
  if (status !== 'ok') throw new HttpError(401, 'wrong');

  const session = await createSession(admin, user_id);
  return json({ access_token: session.access_token, refresh_token: session.refresh_token });
});
