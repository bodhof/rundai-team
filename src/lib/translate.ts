// Automatische Übersetzung von Inhalten (Chat, Aufgaben, Schulungen) über die Server-Funktion "translate".
// Übersetzungen werden im Gerät zwischengespeichert. Ohne DeepL-Schlüssel wird einfach das Original gezeigt.
import { useEffect, useState } from 'react';
import i18n from '../i18n';
import { supabase } from './supabase';

type Pending = { text: string; resolve: (v: string | null) => void };
const STORE = 'rundai.tr';
const mem = new Map<string, string>(Object.entries(JSON.parse(localStorage.getItem(STORE) || '{}')));
let disabled = false;
const queues = new Map<string, Pending[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

function persist() {
  const entries = [...mem.entries()].slice(-800);
  localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(entries)));
}

async function flush() {
  timer = null;
  const all = [...queues.entries()];
  queues.clear();
  for (const [target, items] of all) {
    const texts = [...new Set(items.map((i) => i.text))];
    for (let i = 0; i < texts.length; i += 40) {
      const chunk = texts.slice(i, i + 40);
      try {
        const { data, error } = await supabase.functions.invoke('translate', { body: { texts: chunk, target } });
        if (error) throw error;
        if (!data.enabled) disabled = true;
        chunk.forEach((t, j) => {
          const tr = data.translations[j];
          if (tr) mem.set(target + '|' + t, tr);
        });
      } catch {
        /* Original anzeigen */
      }
    }
    persist();
    items.forEach((i) => i.resolve(mem.get(target + '|' + i.text) ?? null));
  }
}

export function translateText(text: string, target: string): Promise<string | null> {
  const hit = mem.get(target + '|' + text);
  if (hit) return Promise.resolve(hit);
  if (disabled || !text.trim()) return Promise.resolve(null);
  return new Promise((resolve) => {
    const q = queues.get(target) ?? [];
    q.push({ text, resolve });
    queues.set(target, q);
    if (!timer) timer = setTimeout(flush, 60);
  });
}

// Liefert den Text in der eigenen Sprache, wenn er in einer anderen geschrieben wurde
export function useAutoTranslate(text: string, sourceLang: string | null | undefined) {
  const target = i18n.language;
  const needs = !!text && !!sourceLang && sourceLang !== target;
  const [translated, setTranslated] = useState<string | null>(needs ? mem.get(target + '|' + text) ?? null : null);
  useEffect(() => {
    let alive = true;
    if (!needs) return setTranslated(null);
    translateText(text, target).then((t) => alive && setTranslated(t));
    return () => {
      alive = false;
    };
  }, [text, target, needs]);
  return translated;
}
