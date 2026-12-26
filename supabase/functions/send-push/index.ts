// Push-Benachrichtigungen verschicken.
//   { "config": true }                        → liefert den öffentlichen Push-Schlüssel
//   { "test": true }                          → Testnachricht an die eigenen Geräte (immer erlaubt, beachtet die eigenen Einstellungen)
//   { "employee_ids": [...], "department_ids": [...], "title": "...", "body": "...", "url": "/..." }
//                                             → nur Manager und Inhaber
import { adminClient, getCaller, HttpError, isManagerCaller, json, serve } from '../_shared/http.ts';
import type { Lang } from '../_shared/languages.ts';
import { pushToEmployees, type PushText } from '../_shared/push.ts';

const TEST_TEXT: Record<Lang, PushText> = {
  de: { title: 'Rundai.Team', body: 'Push funktioniert. Schön, dass du dabei bist!' },
  en: { title: 'Rundai.Team', body: 'Notifications are working. Welcome aboard!' },
  cs: { title: 'Rundai.Team', body: 'Oznámení fungují. Vítej v týmu!' },
  hu: { title: 'Rundai.Team', body: 'Az értesítések működnek. Üdvözlünk a csapatban!' },
  sq: { title: 'Rundai.Team', body: 'Njoftimet funksionojnë. Mirë se erdhe në ekip!' },
  ar: { title: 'Rundai.Team', body: 'الإشعارات تعمل. أهلاً بك في الفريق!' },
};

serve(async (req) => {
  const admin = adminClient();
  const caller = await getCaller(req, admin);
  const body = await req.json();
  if (body.config === true) return json({ vapid_public_key: Deno.env.get('VAPID_PUBLIC_KEY') ?? null });

  if (body.test === true) {
    if ('service' in caller) throw new HttpError(400, 'test_needs_user');
    return json(await pushToEmployees(admin, [caller.employeeId], (l) => TEST_TEXT[l] ?? TEST_TEXT.de));
  }

  if (!isManagerCaller(caller)) throw new HttpError(403, 'not_allowed');
  if (!body.title) throw new HttpError(400, 'title_required');
  const ids: string[] = [...(body.employee_ids ?? [])];
  if (body.department_ids?.length) {
    const { data } = await admin.from('employee_departments').select('employee_id').in('department_id', body.department_ids);
    ids.push(...(data ?? []).map((r) => r.employee_id));
  }
  return json(await pushToEmployees(admin, ids, () => ({ title: body.title, body: body.body ?? '' }), { url: body.url }));
});
