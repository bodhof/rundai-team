// Einmaliger Import der Mitarbeiterliste aus Connecteam.
//   { "mode": "preview" }  → zeigt, was importiert würde, ändert nichts
//   { "mode": "apply" }    → legt Abteilungen und Mitarbeitende an bzw. aktualisiert sie
// Übernommen werden: Name, Handynummer, E-Mail, Rolle, Abteilungen, Geburtstag, Eintrittsdatum,
// Funktion und (nur bei neuen Personen) die Sprache des Handys.
// Profilfotos werden mitkopiert. Es wird niemand benachrichtigt. Neue Personen können sich erst nach der Freigabe anmelden.
// Nur für Inhaber. Benötigt das Secret CONNECTEAM_API_KEY.
//
// Abteilungen kommen aus einem Auswahlfeld in Connecteam, dessen Name "Abteilung" oder
// "Department" enthält (anderer Name über das Secret CONNECTEAM_DEPARTMENT_FIELD).
// Gibt es so ein Feld nicht, werden die Smart Groups genutzt, deren Name einer Abteilung entspricht.
import { adminClient, getCaller, HttpError, isOwnerCaller, json, serve } from '../_shared/http.ts';
import { ensureAuthUser, lockLogin, setDepartments } from '../_shared/employees.ts';
import { normalizePhone } from '../_shared/phone.ts';
import { extractProfile, mapLanguage, type CtCustomField } from '../_shared/ctfields.ts';

const API = 'https://api.connecteam.com';

type CtUser = {
  userId: number;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  email?: string;
  userType?: string;
  isArchived?: boolean;
  customFields?: CtCustomField[];
  smartGroupsIds?: number[];
  deviceLocale?: string | null;
  profilePictureUrl?: string | null;
};

// Profilfoto aus Connecteam herunterladen und in Rundai.Team ablegen. Fehler werden ignoriert,
// damit ein fehlendes Foto den Import nicht aufhält.
async function copyPhoto(admin: ReturnType<typeof adminClient>, employeeId: string, url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const type = (res.headers.get('content-type') ?? 'image/jpeg').split(';')[0];
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(type)) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.length > 5 * 1024 * 1024) return null;
    const path = `${employeeId}/connecteam-${Date.now()}.${type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'}`;
    const { error } = await admin.storage.from('avatars').upload(path, bytes, { contentType: type, upsert: true });
    return error ? null : path;
  } catch {
    return null;
  }
}

async function ct<T>(path: string): Promise<T> {
  const key = Deno.env.get('CONNECTEAM_API_KEY');
  if (!key) throw new HttpError(400, 'connecteam_key_missing');
  const res = await fetch(API + path, { headers: { 'X-API-KEY': key, Accept: 'application/json' } });
  if (!res.ok) throw new HttpError(502, `connecteam_${res.status}`);
  return (await res.json()) as T;
}

async function fetchUsers(): Promise<CtUser[]> {
  const all: CtUser[] = [];
  const limit = 500;
  for (let offset = 0; offset < 10000; offset += limit) {
    const r = await ct<{ data: { users: CtUser[] } }>(`/users/v1/users?limit=${limit}&offset=${offset}&userStatus=active`);
    all.push(...r.data.users);
    if (r.data.users.length < limit) break;
  }
  return all.filter((u) => !u.isArchived);
}

async function fetchSmartGroups(): Promise<Map<number, string>> {
  try {
    const r = await ct<{ data: { smartGroups?: { id: number; name: string }[] } }>('/users/v1/smart-groups');
    return new Map((r.data.smartGroups ?? []).map((g) => [g.id, g.name]));
  } catch {
    return new Map();
  }
}

function dropdownValues(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'object' && x ? String((x as { value: unknown }).value) : String(x)));
  if (typeof v === 'string' && v) return [v];
  return [];
}

function departmentsOf(u: CtUser, fieldName: string | undefined, groups: Map<number, string>, known: Set<string>): string[] {
  const field = (u.customFields ?? []).find((f) =>
    fieldName ? f.name.toLowerCase() === fieldName.toLowerCase() : /abteilung|department/i.test(f.name),
  );
  if (field) return [...new Set(dropdownValues(field.value).map((s) => s.trim()).filter(Boolean))];
  // Ersatz: Smart Groups, deren Name einer bekannten Abteilung entspricht
  return (u.smartGroupsIds ?? [])
    .map((id) => groups.get(id))
    .filter((n): n is string => !!n && known.has(n.trim().toLowerCase()))
    .map((n) => n.trim());
}

function mapRole(t?: string): 'employee' | 'manager' | 'owner' {
  if (t === 'owner') return 'owner';
  if (t === 'manager' || t === 'admin') return 'manager';
  return 'employee';
}

serve(async (req) => {
  const admin = adminClient();
  const caller = await getCaller(req, admin);
  if (!isOwnerCaller(caller)) throw new HttpError(403, 'owner_only');
  const { mode } = await req.json();

  const [users, groups, deptRes] = await Promise.all([
    fetchUsers(),
    fetchSmartGroups(),
    admin.from('departments').select('id, name'),
  ]);
  const deptByName = new Map((deptRes.data ?? []).map((d) => [d.name.toLowerCase(), d.id as string]));
  const known = new Set(deptByName.keys());
  const fieldName = Deno.env.get('CONNECTEAM_DEPARTMENT_FIELD') || undefined;

  const rows = users.map((u) => {
    const phone = normalizePhone(u.phoneNumber ?? '');
    const profile = extractProfile(u.customFields ?? []);
    return {
      connecteam_id: u.userId,
      first_name: (u.firstName ?? '').trim(),
      last_name: (u.lastName ?? '').trim(),
      phone,
      email: (u.email ?? '').trim() || null,
      role: mapRole(u.userType),
      departments: departmentsOf(u, fieldName, groups, known),
      birthday: profile.birthday,
      hire_date: profile.hire_date,
      job_title: profile.job_title,
      language: mapLanguage(u.deviceLocale),
      photo_url: u.profilePictureUrl || null,
      used: profile.used,
      problem: !phone ? 'phone_invalid' : !(u.firstName ?? '').trim() ? 'name_missing' : null,
    };
  });

  const newDepartments = [
    ...new Set(rows.flatMap((r) => r.departments).filter((d) => !deptByName.has(d.toLowerCase()))),
  ];

  if (mode !== 'apply') {
    // Welche Connecteam-Felder wofür genutzt werden (zur Kontrolle in der Vorschau)
    const fieldsUsed = {
      birthday: [...new Set(rows.map((r) => r.used.birthday).filter(Boolean))],
      hire_date: [...new Set(rows.map((r) => r.used.hire_date).filter(Boolean))],
      job_title: [...new Set(rows.map((r) => r.used.job_title).filter(Boolean))],
    };
    const allFields = [...new Set(users.flatMap((u) => (u.customFields ?? []).map((f) => f.name)))];
    return json({
      users: rows.map(({ used: _u, photo_url, ...r }) => ({ ...r, has_photo: !!photo_url })),
      new_departments: newDepartments, fields_used: fieldsUsed, all_fields: allFields,
      photos: rows.filter((r) => r.photo_url).length,
    });
  }

  for (const name of newDepartments) {
    const { data, error } = await admin.from('departments').insert({ name }).select('id').single();
    if (error) throw error;
    deptByName.set(name.toLowerCase(), data.id);
  }

  let created = 0;
  let updated = 0;
  let photos = 0;
  const failed: { name: string; reason: string }[] = [];

  for (const r of rows) {
    const name = `${r.first_name} ${r.last_name}`.trim();
    if (r.problem || !r.phone) {
      failed.push({ name: name || String(r.connecteam_id), reason: r.problem ?? 'phone_invalid' });
      continue;
    }
    try {
      const { data: existing } = await admin
        .from('employees')
        .select('id, user_id')
        .or(`connecteam_id.eq.${r.connecteam_id},phone.eq.${r.phone}`)
        .limit(1)
        .maybeSingle();

      const user_id = existing?.user_id ?? (await ensureAuthUser(admin, r.phone));
      const record = {
        connecteam_id: r.connecteam_id,
        first_name: r.first_name,
        last_name: r.last_name,
        phone: r.phone,
        email: r.email,
        role: r.role,
        user_id,
        // Leere Werte aus Connecteam überschreiben nichts, was schon in Rundai.Team eingetragen ist
        ...(r.birthday ? { birthday: r.birthday } : {}),
        ...(r.hire_date ? { hire_date: r.hire_date } : {}),
        ...(r.job_title ? { job_title: r.job_title } : {}),
      };
      let id: string;
      if (existing) {
        const { error } = await admin.from('employees').update(record).eq('id', existing.id);
        if (error) throw error;
        id = existing.id;
        updated++;
      } else {
        // Neue Personen können sich erst anmelden, wenn der Zugang freigegeben wird. Es geht keine Nachricht hinaus.
        await lockLogin(admin, user_id);
        const { data, error } = await admin.from('employees').insert({ ...record, language: r.language, access_enabled: false }).select('id').single();
        if (error) throw error;
        id = data.id;
        created++;
      }
      if (r.photo_url) {
        // Eigenes, in Rundai.Team hochgeladenes Foto wird nicht überschrieben
        const { data: cur } = await admin.from('employees').select('avatar_path').eq('id', id).single();
        if (!cur?.avatar_path || cur.avatar_path.includes('/connecteam-')) {
          const path = await copyPhoto(admin, id, r.photo_url);
          if (path) {
            await admin.from('employees').update({ avatar_path: path }).eq('id', id);
            photos++;
          }
        }
      }
      const deptIds = r.departments.map((d) => deptByName.get(d.toLowerCase())).filter((x): x is string => !!x);
      await setDepartments(admin, id, deptIds);
    } catch (e) {
      failed.push({ name, reason: (e as Error).message });
    }
  }

  return json({ created, updated, photos, failed, new_departments: newDepartments });
});
