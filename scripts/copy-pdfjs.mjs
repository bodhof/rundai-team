// Kopiert die Zusatzdateien von pdf.js (Schriften, Bild-Decoder für Scans) nach public/pdfjs.
// Läuft automatisch vor "npm run dev" und "npm run build". Der Ordner ist nicht im Repository.
import { cpSync, rmSync } from 'node:fs';

rmSync('public/pdfjs', { recursive: true, force: true });
for (const dir of ['cmaps', 'standard_fonts', 'wasm', 'iccs']) {
  cpSync(`node_modules/pdfjs-dist/${dir}`, `public/pdfjs/${dir}`, { recursive: true });
}
