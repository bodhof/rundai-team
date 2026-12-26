import { useEffect, useState } from 'react';

export type Loaded<T> = { state: 'loading' } | { state: 'error' } | { state: 'ready'; value: T };

// Lädt eine Datei und wandelt sie für die Anzeige um. "convert" muss eine feste Funktion sein (außerhalb der Komponente).
export function useFileData<T>(url: string, fileName: string, convert: (data: ArrayBuffer, fileName: string) => T | Promise<T>): Loaded<T> {
  const [result, setResult] = useState<Loaded<T>>({ state: 'loading' });
  useEffect(() => {
    const abort = new AbortController();
    setResult({ state: 'loading' });
    (async () => {
      const res = await fetch(url, { signal: abort.signal });
      if (!res.ok) throw new Error(String(res.status));
      const value = await convert(await res.arrayBuffer(), fileName);
      if (!abort.signal.aborted) setResult({ state: 'ready', value });
    })().catch(() => {
      if (!abort.signal.aborted) setResult({ state: 'error' });
    });
    return () => abort.abort();
  }, [url, fileName, convert]);
  return result;
}
