// Übersetzung von Inhalten (Chat, Beiträge, Aufgaben, Schulungen, Wissen) über die Server-Funktion "translate".
// Fremdsprachige Texte werden von selbst übersetzt, alles andere auf Knopfdruck.
// Übersetzungen werden im Gerät zwischengespeichert. Ohne DeepL-Schlüssel wird einfach das Original gezeigt.
import { useEffect, useState, useSyncExternalStore } from 'react';
import i18n from '../i18n';
import { supabase } from './supabase';
import { batches } from './textParts';

type Pending = { text: string; resolve: (v: string | null) => void };
const STORE = 'rundai.tr';
const mem = new Map<string, string>(Object.entries(JSON.parse(localStorage.getItem(STORE) || '{}')));
const listeners = new Set<() => void>();
let version = 0;
let disabled = false;
const queues = new Map<string, Pending[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

function persist() {
  const entries = [...mem.entries()].slice(-800);
  try {
    localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* Speicher voll: Übersetzungen gelten dann nur bis zum Schließen der App */
  }
}

// Fragt den Server, ohne im Gerät etwas zu merken. Was nicht übersetzt werden konnte, ist null.
export async function requestTranslations(texts: string[], target: string): Promise<(string | null)[]> {
  const out: (string | null)[] = [];
  for (const batch of batches(texts)) {
    try {
      const { data, error } = await supabase.functions.invoke('translate', { body: { texts: batch, target } });
      if (error) throw error;
      disabled = !data.enabled;
      out.push(...batch.map((_, i) => (data.translations[i] as string | null) ?? null));
    } catch {
      out.push(...batch.map(() => null));
    }
  }
  return out;
}

async function flush() {
  timer = null;
  const all = [...queues.entries()];
  queues.clear();
  for (const [target, items] of all) {
    const texts = [...new Set(items.map((i) => i.text))];
    const translations = await requestTranslations(texts, target);
    texts.forEach((text, i) => {
      const translated = translations[i];
      if (translated) mem.set(target + '|' + text, translated);
    });
    persist();
    version++;
    listeners.forEach((l) => l());
    items.forEach((i) => i.resolve(mem.get(target + '|' + i.text) ?? null));
  }
}

function translateText(text: string, target: string, onRequest: boolean): Promise<string | null> {
  const hit = mem.get(target + '|' + text);
  if (hit) return Promise.resolve(hit);
  // Auf Knopfdruck wird immer neu gefragt, auch wenn die Übersetzung vorhin noch nicht eingerichtet war
  if (disabled && !onRequest) return Promise.resolve(null);
  return new Promise((resolve) => {
    const q = queues.get(target) ?? [];
    q.push({ text, resolve });
    queues.set(target, q);
    if (!timer) timer = setTimeout(flush, 60);
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

// Übersetzt zusammengehörige Texte in die eigene Sprache, z. B. alle Antworten einer Umfrage
export function useContentTranslation(all: string[], sourceLang: string | null | undefined) {
  const target = i18n.language;
  const texts = all.filter((text) => text.trim());
  const key = target + '|' + texts.join('\u0000');
  const foreign = !!sourceLang && sourceLang !== target;
  const [state, setState] = useState<{ key: string; status: 'loading' | 'done' | 'failed'; requested: boolean } | null>(null);
  const [original, setOriginal] = useState(false);
  useSyncExternalStore(subscribe, () => version);

  useEffect(() => {
    if (!foreign) return;
    let alive = true;
    Promise.all(texts.map((text) => translateText(text, target, false)))
      .then(() => alive && setState((s) => (s?.key === key && s.requested ? s : { key, status: 'done', requested: false })));
    return () => {
      alive = false;
    };
    // texts und target stecken in key
  }, [key, foreign]);

  async function request() {
    setState({ key, status: 'loading', requested: true });
    const result = await Promise.all(texts.map((text) => translateText(text, target, true)));
    setState({ key, status: result.every(Boolean) ? 'done' : 'failed', requested: true });
  }

  const current = state?.key === key ? state : null;
  const find = (text: string) => mem.get(target + '|' + text);
  return {
    foreign,
    original,
    setOriginal,
    request,
    requested: current?.requested ?? false,
    status: current?.status ?? (foreign ? 'loading' : 'done'),
    complete: texts.every((text) => find(text)),
    translated: texts.some((text) => (find(text) ?? text) !== text),
    show: (text: string) => (original ? text : find(text) ?? text),
  };
}
export type ContentTranslation = ReturnType<typeof useContentTranslation>;
