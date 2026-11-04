// Turn an uploaded file (PDF / JPG / PNG) into page images the vision
// model can read, plus the PDF text layer when there is one.
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export const MAX_BYTES = 10 * 1024 * 1024;
export const ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
const MAX_SIDE = 1600;
const MAX_PDF_PAGES = 3;

export function validateFile(file) {
  const okType = ['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || /\.(pdf|jpe?g|png)$/i.test(file.name);
  if (!okType) return 'Only PDF, JPG or PNG files are accepted.';
  if (file.size > MAX_BYTES) return `File is ${(file.size / 1048576).toFixed(1)} MB — the limit is 10 MB.`;
  if (file.size === 0) return 'File is empty.';
  return null;
}

function canvasToJpeg(canvas) {
  return canvas.toDataURL('image/jpeg', 0.8);
}

function fitCanvas(w, h) {
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  return c;
}

async function imageToPage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Could not read this image file.'));
      i.src = url;
    });
    const c = fitCanvas(img.naturalWidth, img.naturalHeight);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return canvasToJpeg(c);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function pdfToPages(file) {
  const data = new Uint8Array(await file.arrayBuffer());
  let pdf;
  try {
    pdf = await pdfjs.getDocument({ data }).promise;
  } catch {
    throw new Error('Could not open this PDF (it may be corrupted or password-protected).');
  }
  const pages = [];
  const texts = [];
  const count = Math.min(pdf.numPages, MAX_PDF_PAGES);
  for (let n = 1; n <= count; n++) {
    const page = await pdf.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const scale = MAX_SIDE / Math.max(base.width, base.height);
    const viewport = page.getViewport({ scale });
    const c = document.createElement('canvas');
    c.width = Math.round(viewport.width);
    c.height = Math.round(viewport.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    pages.push(canvasToJpeg(c));
    const tc = await page.getTextContent();
    texts.push(tc.items.map((i) => i.str).join(' '));
  }
  return { pages, text: texts.join('\n').replace(/\s+\n/g, '\n').trim(), pageCount: pdf.numPages };
}

/** @returns {Promise<{name,size,type,pages:string[],text:string,pageCount:number}>} */
export async function processFile(file) {
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  const base = { name: file.name, size: file.size, type: isPdf ? 'application/pdf' : file.type || 'image/png' };
  if (isPdf) return { ...base, ...(await pdfToPages(file)) };
  return { ...base, pages: [await imageToPage(file)], text: '', pageCount: 1 };
}

export function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}
