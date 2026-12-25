import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './http.ts';

// Legt das Login für eine Handynummer an (oder findet ein vorhandenes) und gibt die Login-ID zurück.
export async function ensureAuthUser(admin: SupabaseClient, phone: string): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({ phone, phone_confirm: true });
  if (data?.user) return data.user.id;

  // Nummer ist schon registriert: vorhandenes Login suchen
  const digits = phone.replace('+', '');
  for (let page = 1; page < 50; page++) {
    const { data: list, error: listErr } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (listErr) break;
    const found = list.users.find((u) => u.phone === digits || u.phone === phone);
    if (found) return found.id;
    if (list.users.length < 200) break;
  }
  throw new HttpError(400, `auth_user_failed: ${error?.message ?? 'unknown'}`);
}

export async function setDepartments(admin: SupabaseClient, employeeId: string, departmentIds: string[]) {
  const { error: delErr } = await admin.from('employee_departments').delete().eq('employee_id', employeeId);
  if (delErr) throw delErr;
  if (departmentIds.length === 0) return;
  const { error } = await admin
    .from('employee_departments')
    .insert(departmentIds.map((department_id) => ({ employee_id: employeeId, department_id })));
  if (error) throw error;
}

// Sperren oder entsperren: Login wird blockiert, Push-Abos werden entfernt. Daten bleiben erhalten.
export async function setActive(admin: SupabaseClient, employeeId: string, active: boolean) {
  const { data: emp, error } = await admin
    .from('employees')
    .update({ is_active: active })
    .eq('id', employeeId)
    .select('user_id, access_enabled')
    .single();
  if (error) throw error;
  if (emp.user_id) {
    // Entsperren nur, wenn der Zugang auch freigegeben ist
    await admin.auth.admin.updateUserById(emp.user_id, { ban_duration: active && emp.access_enabled ? 'none' : '876000h' });
  }
  if (!active) await admin.from('push_subscriptions').delete().eq('employee_id', employeeId);
}

// Login sperren, solange der Zugang nicht freigegeben ist
export async function lockLogin(admin: SupabaseClient, userId: string) {
  const { error } = await admin.auth.admin.updateUserById(userId, { ban_duration: '876000h' });
  if (error) throw new HttpError(400, `auth_update_failed: ${error.message}`);
}

// Zugang freigeben: Login wird möglich (nur für aktive Personen)
export async function enableAccess(admin: SupabaseClient, employeeIds: string[]): Promise<number> {
  const { data, error } = await admin
    .from('employees')
    .update({ access_enabled: true })
    .in('id', employeeIds)
    .eq('access_enabled', false)
    .select('user_id, is_active');
  if (error) throw error;
  for (const e of data ?? []) {
    if (e.user_id && e.is_active) await admin.auth.admin.updateUserById(e.user_id, { ban_duration: 'none' });
  }
  return (data ?? []).length;
}
