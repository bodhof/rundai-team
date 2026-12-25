import { useEffect, useState } from 'react';
import { supabase } from './supabase';

// Profilfotos: Pfade aller Kolleginnen und Kollegen einmal laden, Bild-Links gesammelt anfordern.
const CACHE = 'rundai.avatars';
let paths: Map<string, string> = new Map(JSON.parse(localStorage.getItem(CACHE) ?? '[]'));
let loading: Promise<void> | null = null;
let loadedAt = 0;
const listeners = new Set<() => void>();

export function refreshAvatars(force = false): Promise<void> {
  if (!force && loading) return loading;
  if (!force && Date.now() - loadedAt < 5 * 60 * 1000) return Promise.resolve();
  loading = (async () => {
    const { data } = await supabase.rpc('avatar_paths');
    if (data) {
      paths = new Map((data as { id: string; avatar_path: string }[]).map((r) => [r.id, r.avatar_path]));
      localStorage.setItem(CACHE, JSON.stringify([...paths]));
      loadedAt = Date.now();
      listeners.forEach((l) => l());
    }
    loading = null;
  })();
  return loading;
}

export function setAvatarPath(id: string, path: string | null) {
  if (path) paths.set(id, path);
  else paths.delete(id);
  localStorage.setItem(CACHE, JSON.stringify([...paths]));
  listeners.forEach((l) => l());
}

// Signierte Links gesammelt holen (eine Anfrage für viele Bilder)
const urls = new Map<string, { url: string; until: number }>();
let queue = new Map<string, ((u: string | null) => void)[]>();
let timer: ReturnType<typeof setTimeout> | null = null;

function signedAvatarUrl(path: string): Promise<string | null> {
  const hit = urls.get(path);
  if (hit && hit.until > Date.now()) return Promise.resolve(hit.url);
  return new Promise((resolve) => {
    queue.set(path, [...(queue.get(path) ?? []), resolve]);
    if (!timer) timer = setTimeout(flush, 30);
  });
}

async function flush() {
  const batch = queue;
  queue = new Map();
  timer = null;
  const list = [...batch.keys()];
  const { data } = await supabase.storage.from('avatars').createSignedUrls(list, 60 * 60 * 6);
  const found = new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
  for (const p of list) {
    const u = found.get(p) ?? null;
    if (u) urls.set(p, { url: u, until: Date.now() + 5 * 60 * 60 * 1000 });
    batch.get(p)!.forEach((r) => r(u));
  }
}

export function useAvatarUrl(employeeId: string | null | undefined): string | null {
  const [, force] = useState(0);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    refreshAvatars();
    return () => {
      listeners.delete(l);
    };
  }, []);
  const path = employeeId ? paths.get(employeeId) : undefined;
  useEffect(() => {
    let alive = true;
    setUrl(path ? urls.get(path)?.url ?? null : null);
    if (path) signedAvatarUrl(path).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [path]);
  return url;
}
