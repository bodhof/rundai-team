// Benachrichtigungen zu neuen Inhalten. Wird von der App direkt nach dem Speichern aufgerufen.
//   { "type": "message", "message_id": "..." }           → an alle anderen Mitglieder des Chats
//   { "type": "task", "task_id": "..." }                  → an die zugewiesene Person
//   { "type": "course", "course_id": "...", "remind": false }
//        → an alle Zugewiesenen, die den Kurs noch nicht abgeschlossen haben (nur Manager)
//   { "type": "post", "post_id": "..." }                  → an alle, die den Beitrag sehen
//   { "type": "wish", "wish_id": "..." }                  → an die Person, der gratuliert wurde
//   { "type": "reaction", "employee_id", "kind", "day" } → ebenso, wenn mit einem Emoji gratuliert wurde
//   { "type": "daily" }  (nur mit Server-Schlüssel, einmal am Morgen per GitHub-Zeitplan)
//        → Schulungs-Erinnerungen, montags Übersicht für Manager, Geburtstage
import { adminClient, getCaller, HttpError, isManagerCaller, json, serve } from '../_shared/http.ts';
import { pushToEmployees, T } from '../_shared/push.ts';

const short = (s: string, n = 140) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

serve(async (req) => {
  const admin = adminClient();
  const caller = await getCaller(req, admin);
  const body = await req.json();
  if (body.type === 'daily') {
    if (!('service' in caller)) throw new HttpError(403, 'not_allowed');
    return json(await daily(admin));
  }
  if ('service' in caller) throw new HttpError(400, 'needs_user');

  if (body.type === 'message') {
    const { data: m } = await admin
      .from('messages')
      .select('id, channel_id, sender_id, body, attachment_type, channels(kind, name), employees:sender_id(first_name, last_name)')
      .eq('id', body.message_id)
      .single();
    if (!m || m.sender_id !== caller.employeeId) throw new HttpError(403, 'not_allowed');
    const { data: members } = await admin
      .from('channel_members')
      .select('employee_id')
      .eq('channel_id', m.channel_id)
      .eq('muted', false)
      .neq('employee_id', caller.employeeId);
    const ch = m.channels as unknown as { kind: string; name: string | null };
    const sender = m.employees as unknown as { first_name: string; last_name: string };
    const senderName = `${sender.first_name} ${sender.last_name}`.trim();
    const title = ch.kind === 'direct' ? senderName : `${ch.name ?? 'Chat'} · ${sender.first_name}`;
    const res = await pushToEmployees(
      admin,
      (members ?? []).map((r) => r.employee_id),
      (l) => ({
        title,
        body: m.body
          ? short(m.body)
          : m.attachment_type === 'image' ? T.photo[l] : m.attachment_type === 'audio' ? T.voice[l] : T.file[l],
      }),
      { url: `/chat/${m.channel_id}`, tag: `chat-${m.channel_id}` },
    );
    return json(res);
  }

  if (body.type === 'task') {
    const { data: t } = await admin.from('tasks').select('id, title, assigned_to, created_by, due_date').eq('id', body.task_id).single();
    if (!t) throw new HttpError(404, 'not_found');
    if (!t.assigned_to || t.assigned_to === caller.employeeId) return json({ sent: 0 });
    if (t.created_by !== caller.employeeId && !isManagerCaller(caller)) throw new HttpError(403, 'not_allowed');
    return json(
      await pushToEmployees(admin, [t.assigned_to], (l) => ({
        title: T.newTask[l],
        body: short(t.title) + (t.due_date ? ` · ${T.due[l]} ${t.due_date.split('-').reverse().join('.')}` : ''),
      }), { url: `/aufgaben?task=${t.id}` }),
    );
  }

  if (body.type === 'post') {
    const { data: p } = await admin.from('posts').select('id, author_id, body, department_id, poll_options').eq('id', body.post_id).single();
    if (!p || p.author_id !== caller.employeeId) throw new HttpError(403, 'not_allowed');
    let q = admin.from('employees').select('id').eq('is_active', true).neq('id', caller.employeeId);
    if (p.department_id) {
      const { data: members } = await admin.from('employee_departments').select('employee_id').eq('department_id', p.department_id);
      q = q.in('id', (members ?? []).map((m) => m.employee_id));
    }
    const { data: people } = await q;
    const { data: author } = await admin.from('employees').select('first_name').eq('id', caller.employeeId).single();
    return json(
      await pushToEmployees(admin, (people ?? []).map((r) => r.id), (l) => ({
        title: `${p.poll_options ? T.newPoll[l] : T.newPost[l]} · ${author?.first_name ?? ''}`.trim(),
        body: short(p.body || T.photo[l]),
      }), { url: `/start?post=${p.id}`, tag: `post-${p.id}` }),
    );
  }

  if (body.type === 'wish') {
    const { data: w } = await admin
      .from('celebration_wishes')
      .select('employee_id, author_id, kind, day, body, employees:author_id(first_name, last_name)')
      .eq('id', body.wish_id)
      .single();
    if (!w || w.author_id !== caller.employeeId) throw new HttpError(403, 'not_allowed');
    return json(await pushWish(admin, w, w.employees as unknown as PersonName, short(w.body)));
  }

  if (body.type === 'reaction') {
    const { data: r } = await admin
      .from('celebration_reactions')
      .select('employee_id, kind, day, emoji, employees:author_id(first_name, last_name)')
      .eq('author_id', caller.employeeId).eq('employee_id', body.employee_id).eq('kind', body.kind).eq('day', body.day)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!r) throw new HttpError(403, 'not_allowed');
    return json(await pushWish(admin, r, r.employees as unknown as PersonName, r.emoji));
  }

  if (body.type === 'course') {
    if (!isManagerCaller(caller)) throw new HttpError(403, 'not_allowed');
    const { data: c } = await admin.from('courses').select('id, title, published').eq('id', body.course_id).single();
    if (!c || !c.published) return json({ sent: 0 });
    const { data: status, error } = await admin.rpc('course_status_all', { p_course: c.id });
    if (error) throw error;
    const ids = new Set<string>((status ?? []).filter((s: { status: string }) => s.status !== 'done').map((s: { employee_id: string }) => s.employee_id));
    ids.delete(caller.employeeId);
    return json(
      await pushToEmployees(admin, [...ids], (l) => ({
        title: body.remind ? T.reminder[l] : T.newCourse[l],
        body: short(c.title),
      }), { url: `/schulungen/${c.id}` }),
    );
  }

  throw new HttpError(400, 'unknown_type');
});

type Admin = ReturnType<typeof adminClient>;
type PersonName = { first_name: string; last_name: string };

// Glückwunsch an die gefeierte Person melden
const pushWish = (admin: Admin, c: { employee_id: string; kind: string; day: string }, author: PersonName, text: string) =>
  pushToEmployees(admin, [c.employee_id], (l) => ({
    title: `${T.newWish[l]} ${`${author.first_name} ${author.last_name}`.trim()}`,
    body: text,
  }), { url: '/start', tag: `wish-${c.kind}-${c.day}` });

const fmt = (d: string) => d.split('-').reverse().join('.');

// Tägliche Runde am Morgen
async function daily(admin: Admin) {
  const result: Record<string, number> = {};
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(new Date());

  // 1) Schulungs-Erinnerungen
  const { data: due, error } = await admin.rpc('course_reminders_due');
  if (error) throw error;
  let reminded = 0;
  for (const r of (due ?? []) as { course_id: string; employee_id: string; title: string; due_date: string; status: string }[]) {
    const res = await pushToEmployees(admin, [r.employee_id], (l) => ({
      title: r.status === 'overdue' ? T.overdue[l] : r.status === 'done' ? T.renew[l] : T.reminder[l],
      body: `${short(r.title)} · ${T.due[l]} ${fmt(r.due_date)}`,
    }), { url: `/schulungen/${r.course_id}`, tag: `course-${r.course_id}` });
    await admin.from('course_reminders').insert({ course_id: r.course_id, employee_id: r.employee_id, sent_on: today });
    reminded += res.sent > 0 ? 1 : 0;
  }
  result.course_reminders = (due ?? []).length;
  result.course_reminders_delivered = reminded;

  // 2) Montags: Übersicht für Manager, wer überfällig ist
  const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', weekday: 'short' }).format(new Date());
  if (weekday === 'Mon') {
    const { data: all } = await admin.rpc('course_status_all');
    const overduePeople = new Set(((all ?? []) as { status: string; employee_id: string }[])
      .filter((s) => s.status === 'overdue').map((s) => s.employee_id));
    if (overduePeople.size) {
      const { data: managers } = await admin.from('employees').select('id').eq('is_active', true).in('role', ['manager', 'owner']);
      await pushToEmployees(admin, (managers ?? []).map((m) => m.id), (l) => ({
        title: T.managerSummary[l],
        body: `${T.managerSummaryBody[l]} ${overduePeople.size}`,
      }), { url: '/verwaltung/schulungen', tag: 'course-summary' });
    }
    result.overdue_people = overduePeople.size;
  }

  // 3) Geburtstage von heute an alle
  const md = today.slice(5);
  const { data: people } = await admin.from('employees').select('id, first_name, last_name, birthday')
    .eq('is_active', true).eq('birthday_visible', true).not('birthday', 'is', null);
  const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const kids = (people ?? []).filter((p) => {
    const b = (p.birthday as string).slice(5);
    return b === md || (b === '02-29' && md === '02-28' && !isLeap(Number(today.slice(0, 4))));
  });
  if (kids.length) {
    const { data: everyone } = await admin.from('employees').select('id').eq('is_active', true);
    const names = kids.map((k) => `${k.first_name} ${k.last_name}`.trim()).join(', ');
    const kidIds = new Set(kids.map((k) => k.id));
    await pushToEmployees(admin, (everyone ?? []).map((e) => e.id).filter((id) => !kidIds.has(id)), (l) => ({
      title: `${T.birthday[l]} ${names}`,
      body: T.birthdayBody[l],
    }), { url: '/start', tag: `birthday-${today}` });
  }
  result.birthdays = kids.length;
  return result;
}
