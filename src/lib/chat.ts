import { supabase } from './supabase';

export type ChannelKind = 'department' | 'group' | 'direct' | 'announcement';
export type ChannelRow = {
  id: string;
  kind: ChannelKind;
  name: string | null;
  department_id: string | null;
  is_all_staff: boolean;
  last_message_at: string | null;
  unread: number;
  muted: boolean;
  last_body: string | null;
  last_sender: string | null;
  last_attachment_type: string | null;
  other_employee_id: string | null;
};

export type Message = {
  id: string;
  channel_id: string;
  sender_id: string | null;
  body: string;
  lang: string;
  attachment_path: string | null;
  attachment_type: 'image' | 'audio' | 'file' | null;
  attachment_name: string | null;
  created_at: string;
  deleted_at: string | null;
};

const CACHE = 'rundai.channels';

export async function loadChannels(): Promise<ChannelRow[]> {
  const { data, error } = await supabase.rpc('my_channels');
  if (error) {
    const cached = localStorage.getItem(CACHE);
    if (cached) return JSON.parse(cached);
    throw error;
  }
  localStorage.setItem(CACHE, JSON.stringify(data));
  return data as ChannelRow[];
}

export function cachedChannels(): ChannelRow[] | null {
  const c = localStorage.getItem(CACHE);
  return c ? JSON.parse(c) : null;
}

// Nach dem Senden die anderen benachrichtigen (Fehler hier stören das Senden nicht)
export function notifyMessage(messageId: string) {
  supabase.functions.invoke('notify', { body: { type: 'message', message_id: messageId } }).catch(() => undefined);
}
