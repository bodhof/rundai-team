// Welche Dateien die Wissensdatenbank annimmt und wie sie angezeigt werden
export type DocKind = 'pdf' | 'word' | 'excel' | 'powerpoint' | 'image' | 'video' | 'text';

export const MAX_FILE_SIZE = 50 * 1024 * 1024;

const OOXML = 'application/vnd.openxmlformats-officedocument';
const FORMATS: Record<string, { kind: DocKind; mime: string }> = {
  pdf: { kind: 'pdf', mime: 'application/pdf' },
  docx: { kind: 'word', mime: `${OOXML}.wordprocessingml.document` },
  xlsx: { kind: 'excel', mime: `${OOXML}.spreadsheetml.sheet` },
  csv: { kind: 'excel', mime: 'text/csv' },
  pptx: { kind: 'powerpoint', mime: `${OOXML}.presentationml.presentation` },
  jpg: { kind: 'image', mime: 'image/jpeg' },
  jpeg: { kind: 'image', mime: 'image/jpeg' },
  png: { kind: 'image', mime: 'image/png' },
  webp: { kind: 'image', mime: 'image/webp' },
  gif: { kind: 'image', mime: 'image/gif' },
  mp4: { kind: 'video', mime: 'video/mp4' },
  mov: { kind: 'video', mime: 'video/quicktime' },
  webm: { kind: 'video', mime: 'video/webm' },
  txt: { kind: 'text', mime: 'text/plain' },
};
const OLD_OFFICE = ['doc', 'dot', 'xls', 'ppt', 'pps'];

export const ACCEPT = [...Object.keys(FORMATS), 'heic', 'heif'].map((e) => `.${e}`).join(',');

export const extensionOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');

export type ImportErrorCode = 'old_format' | 'unsupported' | 'too_big' | 'unreadable' | 'failed';
export class ImportError extends Error {
  constructor(public code: ImportErrorCode) {
    super(code);
  }
}

export function formatOf(fileName: string): { kind: DocKind; mime: string } {
  const ext = extensionOf(fileName);
  const format = FORMATS[ext];
  if (!format) throw new ImportError(OLD_OFFICE.includes(ext) ? 'old_format' : 'unsupported');
  return format;
}

// "Haus_ordnung-2026.pdf" → "Haus ordnung-2026"
export const titleFromFileName = (name: string) =>
  name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim() || name;
