// Übersetzt Texte mit DeepL und merkt sich jede Übersetzung.
//   { "texts": ["..."], "target": eine der Sprachen aus _shared/languages.ts }
//   → { "enabled": true|false, "translations": ["..." | null] }
// Ohne Secret DEEPL_API_KEY ist die Übersetzung aus (enabled: false), die App zeigt dann das Original.
import { isLang, type Lang } from '../_shared/languages.ts';
import { adminClient, getCaller, HttpError, json, serve } from '../_shared/http.ts';

const TARGET: Record<Lang, string> = { de: 'DE', en: 'EN-GB', cs: 'CS', hu: 'HU', sq: 'SQ', ar: 'AR' };
// Diese Sprachen gibt DeepL nur als Beta heraus, sie müssen in der Anfrage ausdrücklich erlaubt werden
const BETA: Lang[] = ['sq'];
const MAX_TEXTS = 50;
const MAX_CHARS = 20000;

async function sha256(s: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

serve(async (req) => {
  const admin = adminClient();
  await getCaller(req, admin);
  const { texts, target } = await req.json();
  if (!Array.isArray(texts) || !isLang(target)) throw new HttpError(400, 'bad_request');
  if (texts.length > MAX_TEXTS || texts.reduce((n: number, t: string) => n + String(t).length, 0) > MAX_CHARS) {
    throw new HttpError(413, 'too_much_text');
  }
  const key = Deno.env.get('DEEPL_API_KEY');
  if (!key) return json({ enabled: false, translations: texts.map(() => null) });

  const hashes = await Promise.all(texts.map((t: string) => sha256(String(t))));
  const { data: cached } = await admin.from('translation_cache').select('hash, text').eq('target', target).in('hash', hashes);
  const byHash = new Map((cached ?? []).map((c) => [c.hash, c.text]));

  const missing = [...new Set(hashes.filter((h) => !byHash.has(h)))];
  if (missing.length) {
    const source = missing.map((h) => String(texts[hashes.indexOf(h)]));
    const host = key.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
    const res = await fetch(`${host}/v2/translate`, {
      method: 'POST',
      headers: { Authorization: `DeepL-Auth-Key ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: source, target_lang: TARGET[target], preserve_formatting: true,
        ...(BETA.includes(target) ? { enable_beta_languages: true } : {}),
      }),
    });
    if (!res.ok) {
      console.error('deepl', res.status, await res.text());
      return json({ enabled: true, translations: hashes.map((h) => byHash.get(h) ?? null), error: `deepl_${res.status}` });
    }
    const out = (await res.json()) as { translations: { text: string }[] };
    const rows = missing.map((h, i) => ({ hash: h, target, text: out.translations[i]?.text ?? source[i] }));
    rows.forEach((r) => byHash.set(r.hash, r.text));
    await admin.from('translation_cache').upsert(rows);
  }

  return json({ enabled: true, translations: hashes.map((h) => byHash.get(h) ?? null) });
});
