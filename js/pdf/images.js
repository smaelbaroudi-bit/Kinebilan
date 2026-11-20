// Image safety for pdfmake (shared by the bilan and programme PDFs).
// A corrupt PNG / JPEG makes pdfmake throw asynchronously ("Unknown image format") and never call back:
// images are validated BEFORE building the document, and rendering is bounded by a delay.

const RASTER_RE = /^data:image\/(png|jpe?g);base64,([A-Za-z0-9+/]{12})/i;

/** Sync check: PNG / JPEG data URL whose bytes really start with a PNG / JPEG signature. */
export function okImage(s) {
  const m = typeof s === 'string' && s.length > 64 ? RASTER_RE.exec(s) : null;
  if (!m) return false;
  let head;
  try { head = atob(m[2]); } catch { return false; }
  const b = [...head].map(c => c.charCodeAt(0));
  const png = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  return png || jpg;
}

/** Async check: signature + real decoding by the browser (bounded by `timeoutMs`). Under Node: signature only. */
export async function isDecodableImage(s, timeoutMs = 3000) {
  if (!okImage(s)) return false;
  if (typeof Image === 'undefined') return true;
  return new Promise(resolve => {
    const img = new Image();
    const timer = setTimeout(() => resolve(false), timeoutMs);
    const done = ok => { clearTimeout(timer); resolve(ok); };
    img.onload = () => done(img.naturalWidth > 0 && img.naturalHeight > 0);
    img.onerror = () => done(false);
    img.src = s;
  });
}

/** Copy of the settings where an undecodable logo / signature is replaced by ''. */
export async function sanitizeSettingsImages(settings = {}) {
  const out = { ...(settings || {}) };
  for (const k of ['logo', 'signature']) {
    if (out[k] && !(await isDecodableImage(out[k]))) {
      console.warn(`Image « ${k} » illisible : ignorée dans le PDF`);
      out[k] = '';
    }
  }
  return out;
}

/** pdfmake call (getBlob / getBuffer) bounded by a delay: pdfmake never calls back on some rendering errors. */
export function renderPdf(doc, method = 'getBlob', timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Délai de génération du PDF dépassé')), timeoutMs);
    try {
      window.pdfMake.createPdf(doc)[method](out => { clearTimeout(timer); resolve(out); });
    } catch (e) { clearTimeout(timer); reject(e); }
  });
}
