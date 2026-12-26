// Gemeinsamer Push-Versand für alle Server-Funktionen. Beachtet Stummschaltung, "nur im Dienst" und Ruhezeiten.
import webpush from 'npm:web-push@3.6.7';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { isOnDuty, muteReason, type MuteReason } from './mute.ts';
import { minutesNowIn } from './quiet-hours.ts';

let configured = false;
function configure() {
  if (configured) return;
  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') ?? 'mailto:admin@example.com',
    Deno.env.get('VAPID_PUBLIC_KEY')!,
    Deno.env.get('VAPID_PRIVATE_KEY')!,
  );
  configured = true;
}

export type PushText = { title: string; body: string };
export type Lang = 'de' | 'en' | 'ar';

export async function pushToEmployees(
  admin: SupabaseClient,
  employeeIds: string[],
  text: (lang: Lang) => PushText,
  opts: { url?: string; tag?: string } = {},
): Promise<{ sent: number; skipped: number; removed: number; reasons: MuteReason[] }> {
  const ids = [...new Set(employeeIds)];
  if (ids.length === 0 || !Deno.env.get('VAPID_PRIVATE_KEY')) return { sent: 0, skipped: 0, removed: 0, reasons: [] };
  configure();

  const { data: recipients, error } = await admin
    .from('employees')
    .select('id, language, push_enabled, push_only_on_duty, quiet_hours_enabled, quiet_from, quiet_to, employee_presence(on_duty_until), push_subscriptions(id, endpoint, p256dh, auth)')
    .in('id', ids)
    .eq('is_active', true);
  if (error) throw error;

  const now = minutesNowIn('Europe/Berlin');
  let sent = 0;
  const reasons: MuteReason[] = []; // je stummer Person ein Grund
  const gone: string[] = [];

  await Promise.all(
    (recipients ?? []).map(async (r) => {
      // Eins-zu-eins-Beziehung: die Datenbank liefert ein einzelnes Objekt, die Typen kennen nur Listen
      const presence = r.employee_presence as unknown as { on_duty_until: string | null } | null;
      const reason = muteReason(r, isOnDuty(presence?.on_duty_until), now);
      if (reason) {
        reasons.push(reason);
        return;
      }
      const payload = JSON.stringify({ ...text(r.language as Lang), url: opts.url ?? '/', tag: opts.tag });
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
    }),
  );

  if (gone.length) await admin.from('push_subscriptions').delete().in('id', gone);
  return { sent, skipped: reasons.length, removed: gone.length, reasons };
}

// Kurze Texte für Benachrichtigungen in drei Sprachen
export const T = {
  photo: { de: '📷 Foto', en: '📷 Photo', ar: '📷 صورة' },
  voice: { de: '🎤 Sprachnachricht', en: '🎤 Voice message', ar: '🎤 رسالة صوتية' },
  file: { de: '📎 Datei', en: '📎 File', ar: '📎 ملف' },
  newTask: { de: 'Neue Aufgabe für dich', en: 'New task for you', ar: 'مهمة جديدة لك' },
  newCourse: { de: 'Neue Schulung für dich', en: 'New training for you', ar: 'تدريب جديد لك' },
  reminder: { de: 'Erinnerung: Schulung abschließen', en: 'Reminder: complete your training', ar: 'تذكير: أكمل تدريبك' },
  due: { de: 'Fällig bis', en: 'Due by', ar: 'الموعد النهائي' },
  overdue: { de: 'Schulung überfällig', en: 'Training overdue', ar: 'التدريب متأخر' },
  renew: { de: 'Schulung bald auffrischen', en: 'Training renewal due soon', ar: 'يجب تجديد التدريب قريباً' },
  newPost: { de: 'Neuigkeiten', en: 'News', ar: 'أخبار' },
  newPoll: { de: 'Neue Umfrage', en: 'New poll', ar: 'استطلاع جديد' },
  birthday: { de: '🎂 Heute hat Geburtstag:', en: '🎂 Birthday today:', ar: '🎂 عيد ميلاد اليوم:' },
  birthdayBody: { de: 'Gratuliere im Newsfeed!', en: 'Say congratulations in the news feed!', ar: 'هنّئ في الأخبار!' },
  managerSummary: { de: 'Schulungen überfällig', en: 'Trainings overdue', ar: 'تدريبات متأخرة' },
  managerSummaryBody: { de: 'Personen mit überfälligen Schulungen:', en: 'People with overdue trainings:', ar: 'أشخاص لديهم تدريبات متأخرة:' },
} as const;
