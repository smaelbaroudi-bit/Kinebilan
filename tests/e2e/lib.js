// Shared helpers for KinéBilan QA scripts (Playwright, Chromium mobile emulation).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const BASE = process.env.KB_URL || 'http://127.0.0.1:8765/';
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });

const results = [];
function check(id, desc, ok, detail = '') {
  results.push({ id, desc, ok: !!ok, detail: String(detail ?? '') });
  console.log(`${ok ? 'PASS' : 'FAIL'} [${id}] ${desc}${detail ? ' — ' + detail : ''}`);
  return !!ok;
}
function saveResults(name) {
  fs.writeFileSync(path.join(OUT, `${name}-results.json`), JSON.stringify(results, null, 1));
  const f = results.filter(r => !r.ok).length;
  console.log(`\n${name}: ${results.length - f}/${results.length} PASS, ${f} FAIL`);
}

async function launch({ viewport = { width: 390, height: 844 }, colorScheme = 'light', serviceWorkers = 'block', stubShare = true, context: ctxOpts = {} } = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true, colorScheme, locale: 'fr-FR',
    serviceWorkers, acceptDownloads: true, ...ctxOpts,
  });
  const errors = [];
  const requests = [];
  const dialogs = [];
  if (stubShare) {
    await context.addInitScript(() => {
      try { Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); } catch {}
      try { Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true }); } catch {}
    });
  }
  // 647e993+ : feuille « Bilan complet / Synthèse seule » avant le PDF -> choix automatique (window.__pdfMode, défaut 'complet' ; 'manual' = ne rien faire)
  await context.addInitScript(() => {
    const pick = () => {
      const mode = window.__pdfMode || 'complet';
      if (mode === 'manual') return;
      const b = document.querySelector(`.pdf-choice[data-mode="${mode}"]`);
      if (b && !b.dataset.qaClicked) { b.dataset.qaClicked = '1'; setTimeout(() => b.click(), 50); }
    };
    new MutationObserver(pick).observe(document, { childList: true, subtree: true });
  });
  context.on('request', r => requests.push({ url: r.url(), type: r.resourceType(), sw: !!r.serviceWorker() }));
  const page = await context.newPage();
  attach(page, errors, dialogs);
  return { browser, context, page, errors, requests, dialogs };
}

function attach(page, errors, dialogs) {
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[console.${m.type()}] ${m.text()}`); });
  page.on('pageerror', e => errors.push(`[pageerror] ${e.message}`));
  page.on('dialog', async d => { dialogs.push(`${d.type()}: ${d.message()}`); await d.accept(); });
}

async function shot(page, name, opts = {}) {
  const p = path.join(OUT, name + '.png');
  await page.screenshot({ path: p, fullPage: !!opts.full });
  return p;
}

// Wait for the app to render a route
async function goto(page, hash = '#/') {
  await page.goto(BASE + hash);
  await page.waitForSelector('#app .view, #app .be-root, #app .ba-root', { timeout: 10000 });
  await page.waitForTimeout(150);
}

async function waitView(page, route) {
  await page.waitForSelector(`#app .view[data-route="${route}"]`, { timeout: 10000 });
  await page.waitForTimeout(200);
}

// Overflow / tap-target audit of current screen
async function audit(page) {
  return page.evaluate(() => {
    const vw = window.innerWidth;
    const sw = document.documentElement.scrollWidth;
    const small = [];
    const overflowing = [];
    for (const el of document.querySelectorAll('button, a[href], input, select, textarea, label.btn, [role="button"], [role="radio"]')) {
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden' || el.closest('[hidden]')) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (el.type === 'file' || el.classList.contains('visually-hidden')) continue;
      if (el.type === 'radio' && el.closest('label')) {
        const lr = el.closest('label').getBoundingClientRect();
        if (lr.height < 44 || lr.width < 44) small.push(`label>${el.type} ${Math.round(lr.width)}x${Math.round(lr.height)} "${el.closest('label').textContent.trim().slice(0, 30)}"`);
        continue;
      }
      if (r.height < 44 || r.width < 44) {
        const txt = (el.getAttribute('aria-label') || el.textContent || el.placeholder || el.name || '').trim().replace(/\s+/g, ' ').slice(0, 30);
        small.push(`${el.tagName.toLowerCase()}.${(el.className && el.className.baseVal === undefined ? el.className : '').toString().split(' ').join('.')} ${Math.round(r.width)}x${Math.round(r.height)} "${txt}"`);
      }
      if (r.right > vw + 1) overflowing.push(`${el.tagName.toLowerCase()} right=${Math.round(r.right)} "${(el.textContent || '').trim().slice(0, 30)}"`);
    }
    // elements wider than viewport
    const wide = [];
    for (const el of document.querySelectorAll('#app *')) {
      const r = el.getBoundingClientRect();
      if (r.right > vw + 1 && getComputedStyle(el).position !== 'fixed') {
        // skip children of a horizontally scrollable wrapper
        let p = el.parentElement, scroller = false;
        while (p && p !== document.body) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') { scroller = true; break; } p = p.parentElement; }
        if (!scroller) wide.push(`${el.tagName.toLowerCase()}.${String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).split(' ')[0]} right=${Math.round(r.right)}`);
      }
    }
    // text clipped (ellipsis or overflow hidden with scrollWidth > clientWidth)
    const clipped = [];
    for (const el of document.querySelectorAll('#app *')) {
      if (!el.children.length && el.textContent.trim() && el.scrollWidth > el.clientWidth + 1) {
        const st = getComputedStyle(el);
        if (st.overflow === 'hidden' || st.textOverflow === 'ellipsis' || st.overflowX === 'hidden') clipped.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${el.textContent.trim().slice(0, 40)}"`);
      }
    }
    return { vw, sw, overflow: sw > vw, small: [...new Set(small)], overflowing, wide: [...new Set(wide)].slice(0, 20), clipped: [...new Set(clipped)].slice(0, 20) };
  });
}

// Minimal PNG encoder (RGBA) — generates a fake logo
function makePng(w, h, fn) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const [r, g, b, a] = fn(x, y);
      const o = y * (w * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

// Capture the PDF produced by sharePdf() (download path) and save it
async function capturePdf(page, trigger, name) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), trigger()]);
  const p = path.join(OUT, name + '.pdf');
  await dl.saveAs(p);
  return { path: p, suggested: dl.suggestedFilename() };
}

// Editor helpers
// V1.1: #/bilan/:id opens the guided editor; the V1 accordion editor is on #/bilan/:id/complet.
async function toFullView(page) {
  await page.waitForSelector('.ba-root', { timeout: 10000 });
  const id = decodeURIComponent(page.url().split('#/bilan/')[1].split('/')[0]);
  await page.goto(BASE + '#/bilan/' + encodeURIComponent(id) + '/complet');
  await page.waitForSelector('.be-root', { timeout: 10000 });
  return id;
}
async function openSection(page, sectionId) {
  const card = page.locator(`#be-sec-${sectionId}`);
  await card.waitFor({ timeout: 5000 });
  const expanded = await card.locator('> .be-section-head').getAttribute('aria-expanded');
  if (expanded !== 'true') await card.locator('> .be-section-head').click();
  await page.waitForTimeout(150);
  return card;
}
function fieldIn(page, sectionId, fieldId) {
  return page.locator(`#be-sec-${sectionId} [data-field-id="${fieldId}"]`);
}
async function idb(page, store, key) {
  return page.evaluate(([store, key]) => new Promise((res, rej) => {
    const r = indexedDB.open('kinebilan');
    r.onsuccess = () => {
      const tx = r.result.transaction(store, 'readonly').objectStore(store);
      const q = key === undefined ? tx.getAll() : tx.get(key);
      q.onsuccess = () => { res(q.result); r.result.close(); };
      q.onerror = () => rej(q.error);
    };
    r.onerror = () => rej(r.error);
  }), [store, key]);
}

module.exports = { toFullView, BASE, OUT, launch, attach, shot, goto, waitView, audit, makePng, capturePdf, openSection, fieldIn, idb, check, results, saveResults };
