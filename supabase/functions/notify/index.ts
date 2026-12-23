// Benachrichtigungen zu neuen Inhalten. Wird von der App direkt nach dem Speichern aufgerufen.
//   { "type": "message", "message_id": "..." }           → an alle anderen Mitglieder des Chats
//   { "type": "task", "task_id": "..." }                  → an die zugewiesene Person
//   { "type": "course", "course_id": "...", "remind": false }
//        → an alle Zugewiesenen, die den Kurs noch nicht abgeschlossen haben (nur Manager)
import { adminClient, getCaller, HttpError, isManagerCaller, json, serve } from '../_shared/http.ts';
import { pushToEmployees, T } from '../_shared/push.ts';

const short = (s: string, n = 140) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

serve(async (req) => {
  const admin = adminClient();
  const caller = await getCaller(req, admin);
  if ('service' in caller) throw new HttpError(400, 'needs_user');
  const body = await req.json();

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

  if (body.type === 'course') {
    if (!isManagerCaller(caller)) throw new HttpError(403, 'not_allowed');
    const { data: c } = await admin.from('courses').select('id, title, published').eq('id', body.course_id).single();
    if (!c || !c.published) return json({ sent: 0 });
    const { data: assignments } = await admin.from('course_assignments').select('employee_id, department_id').eq('course_id', c.id);
    const ids = new Set<string>();
    const deptIds = (assignments ?? []).filter((a) => a.department_id).map((a) => a.department_id);
    (assignments ?? []).forEach((a) => a.employee_id && ids.add(a.employee_id));
    if (deptIds.length) {
      const { data } = await admin.from('employee_departments').select('employee_id').in('department_id', deptIds);
      (data ?? []).forEach((r) => ids.add(r.employee_id));
    }
    const { data: done } = await admin.from('course_progress').select('employee_id').eq('course_id', c.id).not('completed_at', 'is', null);
    (done ?? []).forEach((r) => ids.delete(r.employee_id));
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
