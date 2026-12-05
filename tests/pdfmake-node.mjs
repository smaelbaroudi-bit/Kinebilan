// Rendu PDF réel sous Node avec le pdfmake embarqué (vendor/pdfmake, polices Roboto de vfs_fonts.js).
// pdfmake.min.js est une version navigateur : il est exécuté dans un contexte `vm` qui imite `window`.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

let pdfMake = null;

export function loadPdfMakeNode() {
  if (pdfMake) return pdfMake;
  const dir = new URL('../vendor/pdfmake/', import.meta.url);
  const ctx = {
    console, setTimeout, clearTimeout, setImmediate, clearImmediate, queueMicrotask,
    Uint8Array, ArrayBuffer, DataView, TextDecoder, TextEncoder, Buffer, atob, btoa,
    navigator: { userAgent: 'node' },
  };
  ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('pdfmake.min.js', dir), 'utf8'), ctx, { filename: 'pdfmake.min.js' });
  vm.runInContext(readFileSync(new URL('vfs_fonts.js', dir), 'utf8'), ctx, { filename: 'vfs_fonts.js' });
  if (!ctx.pdfMake || !ctx.pdfMake.createPdf) throw new Error('pdfmake non chargé');
  pdfMake = ctx.pdfMake;
  return pdfMake;
}

/** -> Promise<{ buffer: Buffer, pages: number }> ; pages = nombre de pages compté dans le PDF produit. */
export function renderPdfNode(doc, timeoutMs = 20000) {
  const pm = loadPdfMakeNode();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Délai de rendu PDF dépassé')), timeoutMs);
    try {
      pm.createPdf(doc).getBuffer(out => {
        clearTimeout(timer);
        const buffer = Buffer.from(out);
        const pages = (buffer.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
        resolve({ buffer, pages });
      });
    } catch (e) { clearTimeout(timer); reject(e); }
  });
}
