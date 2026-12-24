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

export type Celebration = { employee_id: string; name: string; kind: 'birthday' | 'anniversary'; day: string; years: number | null };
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
  const { data } = await supabase.rpc('upcoming_celebrations', { p_days: 7 });
  return (data ?? []) as Celebration[];
}

export function notifyPost(postId: string) {
  supabase.functions.invoke('notify', { body: { type: 'post', post_id: postId } }).catch(() => undefined);
}
