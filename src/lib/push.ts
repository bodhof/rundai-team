import { callFunction, supabase } from './supabase';
import { pushSupported } from './platform';

// Der öffentliche Push-Schlüssel kommt aus der Einstellung VITE_VAPID_PUBLIC_KEY oder sonst vom Server.
let VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined;
async function vapidKey(): Promise<string | undefined> {
  if (!VAPID) {
    try {
      VAPID = (await callFunction<{ vapid_public_key: string | null }>('send-push', { config: true })).vapid_public_key ?? undefined;
    } catch {
      /* Server nicht erreichbar */
    }
  }
  return VAPID;
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export type PushState = 'unsupported' | 'denied' | 'off' | 'on';

export async function getPushState(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (!(await vapidKey())) return 'unsupported';
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

// Fragt nach der Erlaubnis und meldet dieses Gerät für Push an.
export async function enablePush(): Promise<PushState> {
  const key = await vapidKey();
  if (!pushSupported() || !key) return 'unsupported';
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission === 'denied' ? 'denied' : 'off';

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key) as BufferSource,
    });
  }
  const json = sub.toJSON();
  const { error } = await supabase.rpc('register_push_subscription', {
    p_endpoint: sub.endpoint,
    p_p256dh: json.keys?.p256dh ?? '',
    p_auth: json.keys?.auth ?? '',
    p_user_agent: navigator.userAgent.slice(0, 300),
  });
  if (error) throw error;
  return 'on';
}

export async function disablePush(): Promise<PushState> {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  }
  return 'off';
}
