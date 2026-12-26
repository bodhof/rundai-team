// Mitarbeitende anlegen, ändern, sperren und entsperren. Nur für Manager und Inhaber.
import { adminClient, getCaller, HttpError, isManagerCaller, isOwnerCaller, json, serve } from '../_shared/http.ts';
import { enableAccess, ensureAuthUser, lockLogin, setActive, setDepartments } from '../_shared/employees.ts';
import { isLang, type Lang } from '../_shared/languages.ts';
import { generateLoginCode } from '../_shared/login-code.ts';
import { normalizePhone } from '../_shared/phone.ts';

type EmployeeInput = {
  first_name: string;
  last_name?: string;
  phone: string;
  email?: string | null;
  role?: 'employee' | 'manager' | 'owner';
  language?: Lang;
  department_ids?: string[];
  job_title?: string;
  birthday?: string | null;
  hire_date?: string | null;
};

const isoDate = (v: string | null | undefined, field: string) => {
  const d = (v ?? '').trim();
  if (!d) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || isNaN(Date.parse(d))) throw new HttpError(400, `${field}_invalid`);
  return d;
};

function clean(input: EmployeeInput) {
  const first_name = (input.first_name ?? '').trim();
  if (!first_name) throw new HttpError(400, 'first_name_required');
  const phone = normalizePhone(input.phone ?? '');
  if (!phone) throw new HttpError(400, 'phone_invalid');
  const email = (input.email ?? '').trim() || null;
  const role = input.role ?? 'employee';
  if (!['employee', 'manager', 'owner'].includes(role)) throw new HttpError(400, 'role_invalid');
  const language = input.language ?? 'de';
  if (!isLang(language)) throw new HttpError(400, 'language_invalid');
  return {
    first_name, last_name: (input.last_name ?? '').trim(), phone, email, role, language,
    job_title: (input.job_title ?? '').trim(),
    birthday: isoDate(input.birthday, 'birthday'),
    hire_date: isoDate(input.hire_date, 'hire_date'),
  };
}

serve(async (req) => {
  const admin = adminClient();
  const caller = await getCaller(req, admin);
  if (!isManagerCaller(caller)) throw new HttpError(403, 'not_allowed');

  const body = await req.json();
  const action: string = body.action;

  if (action === 'create') {
    const data = clean(body.employee);
    if (data.role === 'owner' && !isOwnerCaller(caller)) throw new HttpError(403, 'owner_only');

    const { data: existing } = await admin.from('employees').select('id').eq('phone', data.phone).maybeSingle();
    if (existing) throw new HttpError(409, 'phone_exists');

    const user_id = await ensureAuthUser(admin, data.phone);
    // Zugang sofort nur, wenn ausdrücklich gewünscht (oder beim Anlegen der ersten Person über GitHub)
    const access_enabled = 'service' in caller || body.access_enabled === true;
    if (!access_enabled) await lockLogin(admin, user_id);
    const { data: emp, error } = await admin
      .from('employees')
      .insert({ ...data, user_id, access_enabled })
      .select('id')
      .single();
    if (error) throw error;
    await setDepartments(admin, emp.id, body.employee.department_ids ?? []);
    return json({ id: emp.id });
  }

  if (action === 'update') {
    const id: string = body.id;
    const data = clean(body.employee);
    const { data: current, error: curErr } = await admin
      .from('employees')
      .select('id, role, phone, user_id')
      .eq('id', id)
      .single();
    if (curErr) throw new HttpError(404, 'not_found');
    if ((current.role === 'owner' || data.role === 'owner') && !isOwnerCaller(caller)) {
      throw new HttpError(403, 'owner_only');
    }
    if (!('service' in caller) && caller.employeeId === id && data.role !== current.role) {
      throw new HttpError(400, 'cannot_change_own_role');
    }

    if (data.phone !== current.phone) {
      const { data: clash } = await admin.from('employees').select('id').eq('phone', data.phone).maybeSingle();
      if (clash) throw new HttpError(409, 'phone_exists');
      if (current.user_id) {
        const { error } = await admin.auth.admin.updateUserById(current.user_id, { phone: data.phone, phone_confirm: true });
        if (error) throw new HttpError(400, `auth_update_failed: ${error.message}`);
      }
    }

    const { error } = await admin.from('employees').update(data).eq('id', id);
    if (error) throw error;
    await setDepartments(admin, id, body.employee.department_ids ?? []);
    return json({ id });
  }

  // Zugang freigeben: einzelne Personen ({ ids: [...] }) oder alle noch nicht freigegebenen ({ all: true })
  if (action === 'enable_access') {
    if (!isOwnerCaller(caller)) throw new HttpError(403, 'owner_only');
    let ids: string[] = Array.isArray(body.ids) ? body.ids : [];
    if (body.all === true) {
      const { data } = await admin.from('employees').select('id').eq('access_enabled', false).eq('is_active', true);
      ids = (data ?? []).map((r) => r.id);
    }
    return json({ enabled: ids.length ? await enableAccess(admin, ids) : 0 });
  }

  // Profilfoto einer Person setzen oder entfernen (Datei wurde vorher in "avatars/<id>/" hochgeladen)
  if (action === 'set_avatar') {
    const id: string = body.id;
    const path: string | null = body.path ?? null;
    if (path && !path.startsWith(`${id}/`)) throw new HttpError(400, 'path_invalid');
    const { error } = await admin.from('employees').update({ avatar_path: path }).eq('id', id);
    if (error) throw error;
    return json({ id });
  }

  if (action === 'set_active') {
    const id: string = body.id;
    const active = Boolean(body.active);
    const { data: target } = await admin.from('employees').select('role').eq('id', id).single();
    if (!target) throw new HttpError(404, 'not_found');
    if (target.role === 'owner' && !isOwnerCaller(caller)) throw new HttpError(403, 'owner_only');
    if (!('service' in caller) && caller.employeeId === id) throw new HttpError(400, 'cannot_block_self');
    await setActive(admin, id, active);
    return json({ id, active });
  }

  // Festen Anmeldecode vergeben, erneuern oder löschen. Der Code steht nur in dieser einen Antwort.
  // Wer einen Code kennt, kann sich damit als diese Person anmelden. Codes von Managern und Inhabern
  // vergibt deshalb nur der Inhaber.
  if (action === 'set_login_code' || action === 'remove_login_code') {
    const id: string = body.id;
    const { data: target } = await admin.from('employees').select('role').eq('id', id).single();
    if (!target) throw new HttpError(404, 'not_found');
    const isSelf = !('service' in caller) && caller.employeeId === id;
    if (target.role !== 'employee' && !isSelf && !isOwnerCaller(caller)) throw new HttpError(403, 'owner_only');
    const code = action === 'set_login_code' ? generateLoginCode() : null;
    const { error } = await admin.rpc('set_login_code', { p_employee_id: id, p_code: code });
    if (error) throw error;
    return json({ id, code });
  }

  // Codes für alle aktiven Personen, die noch keinen haben. Vorhandene Codes bleiben gültig.
  if (action === 'create_login_codes') {
    if (!isOwnerCaller(caller)) throw new HttpError(403, 'owner_only');
    const { data, error } = await admin.from('employees').select('id').eq('is_active', true).is('login_code_set_at', null);
    if (error) throw error;
    const codes = data.map((r) => ({ id: r.id as string, code: generateLoginCode() }));
    // In kleinen Gruppen: Das Verschlüsseln braucht in der Datenbank etwas Rechenzeit
    const saved: typeof codes = [];
    let failed: unknown = null;
    for (let i = 0; i < codes.length && !failed; i += 8) {
      const group = codes.slice(i, i + 8);
      const results = await Promise.all(group.map((c) => admin.rpc('set_login_code', { p_employee_id: c.id, p_code: c.code })));
      saved.push(...group.filter((_, n) => !results[n].error));
      failed = results.find((r) => r.error)?.error;
    }
    // Schon gespeicherte Codes immer ausgeben, sie lassen sich später nicht mehr anzeigen
    if (failed && !saved.length) throw failed;
    return json({ codes: saved });
  }

  throw new HttpError(400, 'unknown_action');
});
