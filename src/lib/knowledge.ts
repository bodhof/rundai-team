import { supabase } from './supabase';
import { compressImage, uploadFile } from './storage';
import { ImportError, MAX_FILE_SIZE, formatOf, titleFromFileName, type DocKind } from './docs/formats';
import { extractText } from './docs/extract';

export type Folder = { id: string; name: string; all_staff: boolean; sort_order: number };
export type KbDocument = {
  id: string; folder_id: string; title: string; description: string; lang: string; kind: DocKind;
  file_path: string; file_name: string; file_size: number; created_at: string; updated_at: string;
};
// Bewusst ohne search_text, der kann sehr lang sein
export const DOC_FIELDS = 'id, folder_id, title, description, lang, kind, file_path, file_name, file_size, created_at, updated_at';

export async function loadKnowledge(): Promise<{ folders: Folder[]; documents: KbDocument[] }> {
  const [f, d] = await Promise.all([
    supabase.from('kb_folders').select('id, name, all_staff, sort_order').order('sort_order'),
    supabase.from('kb_documents').select(DOC_FIELDS).order('title'),
  ]);
  if (f.error || d.error) throw f.error ?? d.error;
  return { folders: f.data as Folder[], documents: d.data as KbDocument[] };
}

// Prüft die Datei, liest den Text für die Suche und lädt sie hoch
async function storeFile(documentId: string, original: File) {
  let file = original;
  // iPhone-Fotos (HEIC) und Kamerabilder in ein überall lesbares, kleineres JPEG umwandeln
  const isHeic = /\.hei[cf]$/i.test(file.name);
  if (isHeic || /\.jpe?g$/i.test(file.name)) {
    const typed = new File([file], file.name, { type: file.type || 'image/heic' });
    const jpeg = await compressImage(typed, 2400, 0.85);
    if (jpeg.type === 'image/jpeg') file = new File([jpeg], file.name.replace(/\.[^.]+$/, '.jpg'));
    else if (isHeic) throw new ImportError('unsupported');
  }
  const { kind, mime } = formatOf(file.name);
  if (file.size > MAX_FILE_SIZE) throw new ImportError('too_big');
  const search_text = await extractText(file, kind);
  const path = await uploadFile('knowledge', documentId, new File([file], file.name, { type: mime }), file.name);
  return { kind, file_path: path, file_name: file.name, file_size: file.size, search_text };
}

const asImportError = (e: unknown) => (e instanceof ImportError ? e : new ImportError('failed'));

export async function importDocument(file: File, folderId: string, author: { id: string; language: string }): Promise<string> {
  const id = crypto.randomUUID();
  try {
    const stored = await storeFile(id, file);
    const { error } = await supabase.from('kb_documents').insert({
      id, folder_id: folderId, title: titleFromFileName(file.name), lang: author.language, created_by: author.id, ...stored,
    });
    if (error) {
      await supabase.storage.from('knowledge').remove([stored.file_path]);
      throw error;
    }
    return id;
  } catch (e) {
    throw asImportError(e);
  }
}

export async function replaceFile(doc: KbDocument, file: File): Promise<void> {
  try {
    const stored = await storeFile(doc.id, file);
    const { error } = await supabase.from('kb_documents').update(stored).eq('id', doc.id);
    if (error) {
      await supabase.storage.from('knowledge').remove([stored.file_path]);
      throw error;
    }
    await supabase.storage.from('knowledge').remove([doc.file_path]);
  } catch (e) {
    throw asImportError(e);
  }
}

export async function deleteDocument(doc: KbDocument): Promise<boolean> {
  const { error } = await supabase.from('kb_documents').delete().eq('id', doc.id);
  if (error) return false;
  await supabase.storage.from('knowledge').remove([doc.file_path]);
  return true;
}
