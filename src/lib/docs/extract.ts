// Text aus einem Dokument für die Suche. Schlägt das Lesen fehl, ist die Datei beschädigt oder
// mit einem Passwort geschützt und wird beim Import abgelehnt, bevor sie jemand öffnet.
import type { DocKind } from './formats';
import { ImportError, extensionOf } from './formats';

const MAX_TEXT = 200_000;
const MAX_PDF_PAGES = 300;

export async function extractText(file: File, kind: DocKind): Promise<string> {
  if (kind === 'image' || kind === 'video') return '';
  // Die Programmteile zuerst laden: Ein Ladefehler liegt nicht an der Datei
  const read = await reader(kind, extensionOf(file.name));
  try {
    const text = await read(await file.arrayBuffer());
    // Postgres kann das Zeichen U+0000 nicht speichern
    return text.replace(/\u0000/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
  } catch {
    throw new ImportError('unreadable');
  }
}

async function reader(kind: DocKind, ext: string): Promise<(data: ArrayBuffer) => Promise<string>> {
  if (kind === 'pdf') {
    const { openPdf } = await import('./pdf');
    return async (data) => {
      const task = openPdf({ data });
      try {
        const pdf = await task.promise;
        const parts: string[] = [];
        for (let i = 1; i <= Math.min(pdf.numPages, MAX_PDF_PAGES); i++) {
          const page = await pdf.getPage(i);
          const { items } = await page.getTextContent();
          parts.push(items.map((it) => ('str' in it ? it.str + (it.hasEOL ? ' ' : '') : '')).join(''));
          page.cleanup();
        }
        return parts.join(' ');
      } finally {
        await task.destroy();
      }
    };
  }
  if (kind === 'word') {
    const { readDocx } = await import('./word');
    return async (data) => {
      const doc = new DOMParser().parseFromString(await readDocx(data), 'text/html');
      return Array.from(doc.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li'))
        .filter((el) => !el.querySelector('p, li'))
        .map((el) => el.textContent).join(' ');
    };
  }
  if (kind === 'excel') {
    const { readCsv, readXlsx } = await import('./spreadsheet');
    return async (data) => {
      const sheets = ext === 'csv' ? readCsv(data) : await readXlsx(data);
      return sheets.map((s) => [s.name, ...s.rows.flat().map((c) => c?.text ?? '')].join(' ')).join(' ');
    };
  }
  if (kind === 'powerpoint') {
    const { default: JSZip } = await import('jszip');
    return async (data) => {
      const zip = await JSZip.loadAsync(data);
      const slides = zip.file(/^ppt\/slides\/slide\d+\.xml$/);
      if (!slides.length) throw new Error('no slides');
      const texts = await Promise.all(slides.map(async (f) => {
        const doc = new DOMParser().parseFromString(await f.async('string'), 'application/xml');
        return Array.from(doc.getElementsByTagNameNS('*', 'p'))
          .map((p) => Array.from(p.getElementsByTagNameNS('*', 't')).map((t) => t.textContent).join('')).join(' ');
      }));
      return texts.join(' ');
    };
  }
  const { decodeText } = await import('./text');
  return async (data) => decodeText(data);
}
