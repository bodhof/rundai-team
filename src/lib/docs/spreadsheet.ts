// Liest Excel- und CSV-Dateien als einfache Tabellen (Werte wie in Excel formatiert, verbundene Zellen, Fettschrift)
import JSZip from 'jszip';
import * as SSF from 'ssf';
import { decodeText, parseCsv } from './text';

export type Cell = { text: string; bold?: boolean; align?: 'right' | 'center'; colSpan?: number; rowSpan?: number };
// null: von einer verbundenen Zelle überdeckt
export type Sheet = { name: string; rows: (Cell | null)[][]; cut: boolean };

const MAX_ROWS = 1000;
const MAX_COLS = 60;

type Style = { format: string | number; bold: boolean; align?: string };

const parseXml = (xml: string) => new DOMParser().parseFromString(xml, 'application/xml');
const tags = (node: Document | Element, name: string) => Array.from(node.getElementsByTagNameNS('*', name));
const isOn = (v: string | null) => v === '1' || v === 'true';

function columnIndex(ref: string): number {
  let n = 0;
  for (const c of ref.replace(/[^A-Z]/g, '')) n = n * 26 + c.charCodeAt(0) - 64;
  return n - 1;
}
function position(ref: string) {
  return { row: Number(ref.replace(/\D/g, '')) - 1, col: columnIndex(ref) };
}

const NAMES: Record<string, string> = {
  January: 'Januar', February: 'Februar', March: 'März', May: 'Mai', June: 'Juni', July: 'Juli', October: 'Oktober', December: 'Dezember',
  Mar: 'Mrz', Oct: 'Okt', Dec: 'Dez',
  Monday: 'Montag', Tuesday: 'Dienstag', Wednesday: 'Mittwoch', Thursday: 'Donnerstag', Friday: 'Freitag', Saturday: 'Samstag', Sunday: 'Sonntag',
  Mon: 'Mo', Tue: 'Di', Wed: 'Mi', Thu: 'Do', Fri: 'Fr', Sat: 'Sa', Sun: 'So',
};
const NAME_PATTERN = new RegExp(`\\b(${Object.keys(NAMES).join('|')})\\b`, 'g');

// Zahlen und Datumsangaben in deutscher Schreibweise, so wie die Dateien im Haus aussehen
export function formatValue(value: number, format: string | number, date1904 = false): string {
  // 14 und 22 sind die Standard-Datumsformate, die Excel in der Landessprache anzeigt
  let pattern = format === 14 ? 'dd.mm.yyyy' : format === 22 ? 'dd.mm.yyyy hh:mm' : typeof format === 'number' ? SSF.get_table()[format] ?? 'General' : format;
  const isDate = SSF.is_date(pattern);
  // Punkt und Schrägstrich als Trennzeichen im Datum: deutsch immer Punkt. Ohne "\" kann SSF den Punkt nicht lesen.
  if (isDate) pattern = pattern.replace(/"[^"]*"|\\.|[./](?!0)/g, (m) => (m === '.' || m === '/' ? '\\.' : m));
  let text: string;
  try {
    text = SSF.format(pattern, value, { date1904 });
  } catch {
    return String(value).replace('.', ',');
  }
  if (isDate) return text.replace(NAME_PATTERN, (n) => NAMES[n]);
  return text.replace(/\d[\d.,]*\d/g, (n) => n.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.')));
}

// Text einer Zelle ohne die Lautschrift-Zusätze (rPh)
const richText = (node: Element) =>
  tags(node, 't').filter((t) => (t.parentNode as Element).localName !== 'rPh').map((t) => t.textContent ?? '').join('');

function readStyles(doc: Document | null): Style[] {
  if (!doc) return [];
  const custom = new Map(tags(doc, 'numFmt').map((n) => [Number(n.getAttribute('numFmtId')), n.getAttribute('formatCode') ?? 'General']));
  const fonts = tags(doc, 'fonts')[0];
  const bold = fonts ? tags(fonts, 'font').map((f) => tags(f, 'b').some((b) => !b.hasAttribute('val') || isOn(b.getAttribute('val')))) : [];
  const xfs = tags(doc, 'cellXfs')[0];
  return (xfs ? tags(xfs, 'xf') : []).map((xf) => {
    const id = Number(xf.getAttribute('numFmtId') ?? 0);
    return {
      format: custom.get(id) ?? id,
      bold: bold[Number(xf.getAttribute('fontId') ?? 0)] ?? false,
      align: tags(xf, 'alignment')[0]?.getAttribute('horizontal') ?? undefined,
    };
  });
}

function readCell(c: Element, shared: string[], style: Style | undefined, date1904: boolean): Cell {
  const type = c.getAttribute('t');
  const raw = tags(c, 'v')[0]?.textContent ?? '';
  let text = raw;
  let numeric = false;
  if (type === 's') text = shared[Number(raw)] ?? '';
  else if (type === 'inlineStr') text = richText(c);
  else if (type === 'b') text = raw === '1' ? 'WAHR' : 'FALSCH';
  else if (type !== 'str' && type !== 'e' && type !== 'd' && raw !== '') {
    numeric = true;
    text = formatValue(Number(raw), style?.format ?? 0, date1904);
  }
  const align = style?.align === 'center' ? 'center' : style?.align === 'right' || (numeric && style?.align !== 'left') ? 'right' : undefined;
  return { text, ...(style?.bold ? { bold: true } : {}), ...(align ? { align } : {}) };
}

function readSheet(name: string, doc: Document, shared: string[], styles: Style[], date1904: boolean): Sheet {
  const hiddenCols = new Set<number>();
  for (const col of tags(doc, 'col')) {
    if (!isOn(col.getAttribute('hidden'))) continue;
    const last = Math.min(Number(col.getAttribute('max')), MAX_COLS);
    for (let i = Number(col.getAttribute('min')); i <= last; i++) hiddenCols.add(i - 1);
  }

  let cut = false;
  const grid = new Map<number, Map<number, Cell>>();
  const hiddenRows = new Set<number>();
  let nextRow = 0;
  for (const r of tags(doc, 'row')) {
    const row = r.hasAttribute('r') ? Number(r.getAttribute('r')) - 1 : nextRow;
    nextRow = row + 1;
    if (isOn(r.getAttribute('hidden'))) hiddenRows.add(row);
    let nextCol = 0;
    for (const c of tags(r, 'c')) {
      const col = c.hasAttribute('r') ? columnIndex(c.getAttribute('r')!) : nextCol;
      nextCol = col + 1;
      const cell = readCell(c, shared, styles[Number(c.getAttribute('s') ?? 0)], date1904);
      if (cell.text === '') continue;
      if (row >= MAX_ROWS || col >= MAX_COLS) { cut = true; continue; }
      if (!grid.has(row)) grid.set(row, new Map());
      grid.get(row)!.set(col, cell);
    }
  }

  const lastRow = Math.max(-1, ...grid.keys());
  const lastCol = Math.max(-1, ...[...grid.values()].flatMap((r) => [...r.keys()]));
  const rowNumbers = Array.from({ length: lastRow + 1 }, (_, i) => i).filter((i) => !hiddenRows.has(i));
  const colNumbers = Array.from({ length: lastCol + 1 }, (_, i) => i).filter((i) => !hiddenCols.has(i));

  const covered = new Set<string>();
  const spans = new Map<string, { colSpan: number; rowSpan: number }>();
  for (const m of tags(doc, 'mergeCell')) {
    const [from, to = from] = (m.getAttribute('ref') ?? '').split(':');
    if (!from) continue;
    const a = position(from);
    const b = position(to);
    const rows = rowNumbers.filter((r) => r >= a.row && r <= b.row);
    const cols = colNumbers.filter((c) => c >= a.col && c <= b.col);
    if (!rows.length || !cols.length) continue;
    rows.forEach((r) => cols.forEach((c) => covered.add(`${r}:${c}`)));
    const first = `${rows[0]}:${cols[0]}`;
    covered.delete(first);
    spans.set(first, { colSpan: cols.length, rowSpan: rows.length });
    // Ist die erste Zeile oder Spalte ausgeblendet, steht der Wert trotzdem in der sichtbaren Zelle
    const value = grid.get(a.row)?.get(a.col);
    if (value && grid.has(rows[0])) grid.get(rows[0])!.set(cols[0], value);
  }

  const rows = rowNumbers.map((r) =>
    colNumbers.map((c) => {
      const key = `${r}:${c}`;
      if (covered.has(key)) return null;
      return { ...(grid.get(r)?.get(c) ?? { text: '' }), ...spans.get(key) };
    }),
  );
  return { name, rows, cut };
}

export async function readXlsx(data: ArrayBuffer): Promise<Sheet[]> {
  const zip = await JSZip.loadAsync(data);
  const load = async (path: string) => {
    const file = zip.file(path);
    return file ? parseXml(await file.async('string')) : null;
  };
  const workbook = await load('xl/workbook.xml');
  if (!workbook) throw new Error('no workbook');
  const relations = await load('xl/_rels/workbook.xml.rels');
  const target = new Map((relations ? tags(relations, 'Relationship') : []).map((r) => {
    const path = r.getAttribute('Target') ?? '';
    return [r.getAttribute('Id'), path.startsWith('/') ? path.slice(1) : `xl/${path}`];
  }));
  const sharedDoc = await load('xl/sharedStrings.xml');
  const shared = sharedDoc ? tags(sharedDoc, 'si').map(richText) : [];
  const styles = readStyles(await load('xl/styles.xml'));
  const date1904 = isOn(tags(workbook, 'workbookPr')[0]?.getAttribute('date1904') ?? null);

  const sheets: Sheet[] = [];
  for (const s of tags(workbook, 'sheet')) {
    if ((s.getAttribute('state') ?? 'visible') !== 'visible') continue;
    const id = Array.from(s.attributes).find((a) => a.localName === 'id')?.value ?? null;
    const doc = await load(target.get(id) ?? '');
    if (doc) sheets.push(readSheet(s.getAttribute('name') ?? '', doc, shared, styles, date1904));
  }
  return sheets;
}

export function readCsv(data: ArrayBuffer): Sheet[] {
  const all = parseCsv(decodeText(data).replace(/^\uFEFF/, ''));
  const cut = all.length > MAX_ROWS || all.some((r) => r.length > MAX_COLS);
  return [{ name: 'CSV', cut, rows: all.slice(0, MAX_ROWS).map((r) => r.slice(0, MAX_COLS).map((text) => ({ text }))) }];
}
