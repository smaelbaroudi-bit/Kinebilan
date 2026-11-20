// On-demand loading of pdfmake 0.2 (classic scripts -> global window.pdfMake), OPT-1.
// Not loaded at startup any more (1 MB gzip): injected on the first PDF generation, from the service worker
// cache when offline (both files stay in the precache). Same-origin <script> elements: allowed by the CSP.

let pending = null;

function inject(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = false;
    s.onload = () => resolve();
    s.onerror = () => { s.remove(); reject(new Error(`Chargement du moteur PDF impossible (${src.split('/').pop()})`)); };
    document.head.appendChild(s);
  });
}

/** -> Promise<window.pdfMake>, loads pdfmake.min.js then vfs_fonts.js once (memoized; retried after a failure). */
export function loadPdfMake() {
  if (!pending) {
    pending = (async () => {
      const base = new URL('../../vendor/pdfmake/', import.meta.url);
      if (!(window.pdfMake && window.pdfMake.createPdf)) await inject(new URL('pdfmake.min.js', base).href);
      await inject(new URL('vfs_fonts.js', base).href);
      if (!(window.pdfMake && window.pdfMake.createPdf)) throw new Error('pdfmake non chargé');
      return window.pdfMake;
    })().catch(err => { pending = null; throw err; });
  }
  return pending;
}
