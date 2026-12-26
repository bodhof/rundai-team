// Markiert die Suchwörter in einem Text. Vergleicht wie die Suche auf dem Server (search_fold):
// Groß- und Kleinschreibung sowie Akzente zählen nicht.
const ARABIC: Record<string, string> = { ة: 'ه', ى: 'ي' };

// Die Länge bleibt gleich, damit Fundstellen auch im ursprünglichen Text stimmen
const fold = (text: string) =>
  text.split('').map((c) => ARABIC[c] ?? (c.toLowerCase().normalize('NFD')[0] || c)).join('');

export type Part = { text: string; hit: boolean };

export function highlight(original: string, query: string): Part[] {
  const text = original.normalize('NFC');
  const folded = fold(text);
  const terms = fold(query.normalize('NFC')).split(/\s+/).filter(Boolean)
    .map((w) => w.replace(/ß/g, 'ss')).flatMap((w) => (w.includes('ss') ? [w, w.replace(/ss/g, 'ß')] : [w]));
  const marked = new Array<boolean>(text.length).fill(false);
  for (const term of terms) {
    for (let i = folded.indexOf(term); i >= 0; i = folded.indexOf(term, i + term.length)) marked.fill(true, i, i + term.length);
  }
  const parts: Part[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = parts[parts.length - 1];
    if (last && last.hit === marked[i]) last.text += text[i];
    else parts.push({ text: text[i], hit: marked[i] });
  }
  return parts;
}
