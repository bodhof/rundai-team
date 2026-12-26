import i18n from '../i18n';
import { supabase } from './supabase';

export type Post = {
  id: string;
  author_id: string | null;
  author_name: string | null;
  body: string;
  lang: string;
  image_path: string | null;
  department_id: string | null;
  department_name: string | null;
  pinned: boolean;
  created_at: string;
  edited_at: string | null;
  likes: number;
  liked: boolean;
  comments: number;
  poll_options: string[] | null;
  poll_multi: boolean;
  poll_anonymous: boolean;
  poll_closes_at: string | null;
  poll_counts: number[] | null;
  my_votes: number[] | null;
  voters: number | null;
};

export type Reaction = { emoji: string; names: string[]; mine: boolean };
export type Celebration = { employee_id: string; name: string; kind: 'birthday' | 'anniversary'; day: string; years: number | null; wishes: number; reactions: Reaction[] };
export type Comment = { id: string; author_id: string | null; author_name: string | null; body: string; lang: string; created_at: string };

const CACHE = 'rundai.feed';

export async function loadFeed(before?: string): Promise<Post[]> {
  const { data, error } = await supabase.rpc('feed', { p_before: before ?? null, p_limit: 20 });
  if (error) {
    if (!before) {
      const c = localStorage.getItem(CACHE);
      if (c) return JSON.parse(c);
    }
    throw error;
  }
  if (!before) localStorage.setItem(CACHE, JSON.stringify(data));
  return data as Post[];
}

export const cachedFeed = (): Post[] | null => {
  const c = localStorage.getItem(CACHE);
  return c ? JSON.parse(c) : null;
};

export async function loadPinned(): Promise<Post[]> {
  const { data } = await supabase.rpc('feed', { p_pinned: true, p_limit: 10 });
  return (data ?? []) as Post[];
}

export async function loadCelebrations(): Promise<Celebration[]> {
  const { data } = await supabase.rpc('upcoming_celebrations', { p_days: 3 });
  // Die App kann beim Aktualisieren kurz neuer sein als die Datenbank, dann fehlen die Emojis noch
  return ((data ?? []) as Celebration[]).map((c) => ({ ...c, reactions: c.reactions ?? [] }));
}

// Emojis zum Gratulieren mit einem Tipp. Die Datenbank erlaubt nur diese (celebration_reactions).
export const CELEBRATION_EMOJIS: Record<Celebration['kind'], string[]> = {
  birthday: ['🎉', '🎂', '💐', '👏', '❤️'],
  anniversary: ['🎉', '⭐', '💐', '👏', '❤️'],
};

export async function setReaction(c: Celebration, authorId: string, emoji: string, on: boolean): Promise<boolean> {
  const row = { employee_id: c.employee_id, kind: c.kind, day: c.day, author_id: authorId, emoji };
  const { error } = on
    ? await supabase.from('celebration_reactions').insert(row)
    : await supabase.from('celebration_reactions').delete().match(row);
  if (error) return false;
  // Nur beim ersten Emoji melden, nicht bei jedem weiteren
  if (on && !c.reactions.some((r) => r.mine)) {
    supabase.functions.invoke('notify', { body: { type: 'reaction', employee_id: c.employee_id, kind: c.kind, day: c.day } }).catch(() => undefined);
  }
  return true;
}

// Längster erlaubter Glückwunsch, wie in der Datenbank
export const WISH_MAX = 500;

export async function loadWishes(c: Celebration): Promise<Comment[] | null> {
  const { data, error } = await supabase.rpc('celebration_wish_list', { p_employee: c.employee_id, p_kind: c.kind, p_day: c.day });
  return error ? null : (data as Comment[]);
}

export async function sendWish(c: Celebration, authorId: string, body: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('celebration_wishes')
    .insert({ employee_id: c.employee_id, kind: c.kind, day: c.day, author_id: authorId, body, lang: i18n.language })
    .select('id')
    .single();
  if (error) return false;
  supabase.functions.invoke('notify', { body: { type: 'wish', wish_id: data.id } }).catch(() => undefined);
  return true;
}

export async function deleteWish(id: string): Promise<boolean> {
  const { error } = await supabase.from('celebration_wishes').delete().eq('id', id);
  return !error;
}

export function notifyPost(postId: string) {
  supabase.functions.invoke('notify', { body: { type: 'post', post_id: postId } }).catch(() => undefined);
}
