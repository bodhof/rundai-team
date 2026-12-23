// Verschickt Push-Benachrichtigungen an Mitarbeitende und beachtet deren Ruhezeiten.
//
// Aufruf durch eine angemeldete Person:
//   { "config": true }                        → liefert den öffentlichen Push-Schlüssel
//   { "test": true }                          → Testnachricht an die eigenen Geräte (immer erlaubt)
//   { "employee_ids": [...], "department_ids": [...], "title": "...", "body": "...", "url": "/..." }
//                                             → nur Manager und Inhaber
// Spätere Module (Chat, Aufgaben) rufen die Funktion mit dem Service-Schlüssel auf.
import webpush from 'npm:web-push@3.6.7';
import { adminClient, getCaller, HttpError, isManagerCaller, json, serve } from '../_shared/http.ts';
import { isInQuietHours, minutesNowIn } from '../_shared/quiet-hours.ts';

const TEST_TEXT: Record<string, { title: string; body: string }> = {
  de: { title: 'Rundai.Team', body: 'Push funktioniert. Schön, dass du dabei bist!' },
  en: { title: 'Rundai.Team', body: 'Notifications are working. Welcome aboard!' },
  ar: { title: 'Rundai.Team', body: 'الإشعارات تعمل. أهلاً بك في الفريق!' },
};

webpush.setVapidDetails(
  Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com',
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!,
);

serve(async (req) => {
  const admin = adminClient();
  const caller = await getCaller(req, admin);
  const body = await req.json();
  // Öffentlicher Push-Schlüssel für die App (nicht geheim)
  if (body.config === true) return json({ vapid_public_key: Deno.env.get('VAPID_PUBLIC_KEY') ?? null });
  const test = body.test === true;

  let employeeIds: string[] = [];
  if (test) {
    if ('service' in caller) throw new HttpError(400, 'test_needs_user');
    employeeIds = [caller.employeeId];
  } else {
    if (!isManagerCaller(caller)) throw new HttpError(403, 'not_allowed');
    employeeIds = [...(body.employee_ids ?? [])];
    if (body.department_ids?.length) {
      const { data } = await admin
        .from('employee_departments')
        .select('employee_id')
        .in('department_id', body.department_ids);
      employeeIds.push(...(data ?? []).map((r) => r.employee_id));
    }
    if (!body.title) throw new HttpError(400, 'title_required');
  }
  employeeIds = [...new Set(employeeIds)];
  if (employeeIds.length === 0) return json({ sent: 0, skipped: 0 });

  const { data: recipients, error } = await admin
    .from('employees')
    .select('id, language, push_enabled, quiet_hours_enabled, quiet_from, quiet_to, push_subscriptions(id, endpoint, p256dh, auth)')
    .in('id', employeeIds)
    .eq('is_active', true);
  if (error) throw error;

  const now = minutesNowIn('Europe/Berlin');
  let sent = 0;
  let skipped = 0;
  const gone: string[] = [];

  for (const r of recipients ?? []) {
    const muted = !r.push_enabled || (r.quiet_hours_enabled && isInQuietHours(r.quiet_from, r.quiet_to, now));
    if (muted && !test) {
      skipped++;
      continue;
    }
    const text = test ? TEST_TEXT[r.language] ?? TEST_TEXT.de : { title: body.title, body: body.body ?? '' };
    const payload = JSON.stringify({ ...text, url: body.url ?? '/' });

    for (const s of r.push_subscriptions ?? []) {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
          TTL: 60 * 60 * 12,
          urgency: 'normal',
        });
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(s.id);
        else console.error('push failed', status, (e as Error).message);
      }
    }
  }

  if (gone.length) await admin.from('push_subscriptions').delete().in('id', gone);
  return json({ sent, skipped, removed: gone.length });
});
