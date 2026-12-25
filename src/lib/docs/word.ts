// Word-Dokumente als gut lesbarer Fließtext, der sich an die Bildschirmbreite anpasst
import mammoth from 'mammoth';
import DOMPurify from 'dompurify';

const SHOWN_IMAGES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];

export async function readDocx(data: ArrayBuffer): Promise<string> {
  const { value } = await mammoth.convertToHtml({ arrayBuffer: data }, {
    styleMap: ['u => u', "p[style-name='Title'] => h1.doc-title:fresh", "p[style-name='Subtitle'] => p.doc-subtitle:fresh"],
    // Alte Windows-Grafiken (EMF/WMF) kann kein Browser anzeigen
    convertImage: mammoth.images.imgElement(async (image) => ({
      src: SHOWN_IMAGES.includes(image.contentType) ? `data:${image.contentType};base64,${await image.read('base64')}` : '',
    })),
  });
  return cleanHtml(value);
}

export function cleanHtml(html: string): string {
  const clean = DOMPurify.sanitize(html, { FORBID_TAGS: ['style', 'form', 'input'], FORBID_ATTR: ['style'] });
  const { body } = new DOMParser().parseFromString(clean, 'text/html');
  body.querySelectorAll('img').forEach((img) => {
    if (!img.getAttribute('src')?.startsWith('data:image/')) img.remove();
  });
  body.querySelectorAll('a[href]').forEach((a) => {
    if (a.getAttribute('href')!.startsWith('#')) return;
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  });
  // Breite Tabellen einzeln seitlich schiebbar machen
  body.querySelectorAll('table').forEach((table) => {
    if (table.parentElement?.closest('table')) return;
    const wrap = body.ownerDocument.createElement('div');
    wrap.className = 'doc-table';
    table.replaceWith(wrap);
    wrap.append(table);
  });
  // Schreibrichtung je Absatz (z. B. arabische Dokumente)
  body.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, td, th').forEach((el) => el.setAttribute('dir', 'auto'));
  return body.innerHTML;
}
