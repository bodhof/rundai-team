// Teilt Texte so auf, dass jede Anfrage unter den Grenzen der Server-Funktion "translate" bleibt
// (50 Texte, 20.000 Zeichen).
const MAX_TEXTS = 40;
const MAX_CHARS = 18_000;

export function batches(texts: string[]): string[][] {
  const out: string[][] = [];
  let chars = 0;
  for (const text of texts) {
    const last = out[out.length - 1];
    if (last && last.length < MAX_TEXTS && chars + text.length <= MAX_CHARS) {
      last.push(text);
      chars += text.length;
    } else {
      out.push([text]);
      chars = text.length;
    }
  }
  return out;
}

// Zerlegt einen langen Text an Satzenden in Absätze von höchstens etwa `size` Zeichen.
// Sätze, die selbst länger sind (z. B. Tabellen), werden an Leerzeichen getrennt.
export function paragraphs(text: string, size = 600): string[] {
  const out: string[] = [];
  let current = '';
  const add = (piece: string) => {
    if (current && current.length + 1 + piece.length > size) {
      out.push(current);
      current = '';
    }
    current = current ? `${current} ${piece}` : piece;
  };
  for (const sentence of text.trim().split(/(?<=[.!?؟])\s+/)) {
    if (sentence.length <= size) add(sentence);
    else sentence.split(/\s+/).forEach(add);
  }
  if (current) out.push(current);
  return out;
}
