import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import type { PersonContact } from '../components/PersonCard';
import type { ChannelKind, Message } from './chat';
import type { DocKind } from './docs/formats';

export type PersonHit = PersonContact & { departments: string[] };
// Ein Treffer ohne message_id ist ein Chat, dessen Name passt
export type ChatHit = {
  channel_id: string; kind: ChannelKind; channel_name: string | null; other_employee_id: string | null;
  message_id: string | null; sender: string | null; snippet: string | null;
  attachment_type: Message['attachment_type']; attachment_name: string | null; created_at: string | null;
};
export type TaskHit = {
  id: string; list_id: string | null; list_name: string | null; title: string; lang: string;
  snippet: string | null; due_date: string | null; completed_at: string | null;
};
export type CourseHit = { id: string; title: string; lang: string; lesson_id: string | null; snippet: string | null };
export type DocHit = { id: string; title: string; lang: string; kind: DocKind; folder_name: string; snippet: string | null };

export const AREAS = ['people', 'chats', 'tasks', 'courses', 'documents'] as const;
export type Area = (typeof AREAS)[number];
export type Hits = { people: PersonHit[]; chats: ChatHit[]; tasks: TaskHit[]; courses: CourseHit[]; documents: DocHit[] };

export const MIN_LENGTH = 2;
// Mehr liefert der Server nicht
export const MAX_HITS = 199;

export type SearchState = { query: string; hits: Partial<Hits>; more: Partial<Record<Area, boolean>> };

// Sucht in den gewünschten Bereichen. Was jemand finden darf, entscheidet der Server.
export function useSearch(query: string, areas: readonly Area[], limit: number) {
  const [result, setResult] = useState<SearchState | null>(null);
  const [error, setError] = useState(false);
  const key = areas.join();

  useEffect(() => {
    setError(false);
    let alive = true;
    (async () => {
      // Ein Treffer mehr als gezeigt wird verrät, ob es weitere gibt
      const answers = await Promise.all(areas.map((a) => supabase.rpc(`search_${a}`, { p_query: query, p_limit: limit + 1 })));
      if (!alive) return;
      if (answers.some((a) => a.error)) return setError(true);
      const next: SearchState = { query, hits: {}, more: {} };
      areas.forEach((a, i) => {
        const rows = answers[i].data as unknown[];
        Object.assign(next.hits, { [a]: rows.slice(0, limit) });
        next.more[a] = rows.length > limit;
      });
      setResult(next);
    })();
    return () => {
      alive = false;
    };
    // areas steckt in key
  }, [query, key, limit]);

  return { result, error };
}
