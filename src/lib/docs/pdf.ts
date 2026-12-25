// pdf.js in der Fassung für ältere Handys; Zusatzdateien liegen unter /pdfjs (siehe scripts/copy-pdfjs.mjs)
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import PdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs?worker';

export type { PDFDocumentProxy } from 'pdfjs-dist';

let worker: Worker | null = null;

export function openPdf(source: { url: string } | { data: ArrayBuffer }) {
  if (!worker) {
    worker = new PdfWorker();
    pdfjs.GlobalWorkerOptions.workerPort = worker;
  }
  return pdfjs.getDocument({
    ...source,
    cMapUrl: '/pdfjs/cmaps/',
    standardFontDataUrl: '/pdfjs/standard_fonts/',
    wasmUrl: '/pdfjs/wasm/',
    iccUrl: '/pdfjs/iccs/',
  });
}
