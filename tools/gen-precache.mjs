// Regenerates the PRECACHE list in sw.js from the files actually shipped.
// Usage: node tools/gen-precache.mjs [--bump]
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const include = ['index.html', 'manifest.webmanifest', 'icons', 'css', 'js', 'vendor/pdfmake'];
const exts = /\.(html|webmanifest|png|css|js)$/;

function walk(p) {
  const full = join(root, p);
  if (statSync(full).isDirectory()) return readdirSync(full).sort().flatMap(f => walk(join(p, f)));
  return exts.test(p) ? [p] : [];
}

const files = ['./', ...include.flatMap(walk).map(f => './' + relative('.', f))];
let sw = readFileSync(join(root, 'sw.js'), 'utf8');
sw = sw.replace(/const PRECACHE = \[[\s\S]*?\];/, `const PRECACHE = [\n${files.map(f => `  '${f}',`).join('\n')}\n];`);
if (process.argv.includes('--bump')) {
  sw = sw.replace(/const CACHE_VERSION = 'v(\d+)';/, (_, n) => `const CACHE_VERSION = 'v${+n + 1}';`);
}
writeFileSync(join(root, 'sw.js'), sw);
console.log(`${files.length} fichiers précachés`);
