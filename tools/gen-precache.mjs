// Regenerates the PRECACHE list and CACHE_VERSION in sw.js from the files actually shipped.
// CACHE_VERSION = first 8 hex chars of a SHA-256 over the precached files (path + content): any change to a
// shipped file gives a new version, so installed apps are offered the update (OPT-3). No manual bump.
// Usage: node tools/gen-precache.mjs          -> rewrites sw.js
//        node tools/gen-precache.mjs --check  -> exit code 1 if sw.js is out of date (used by tests/run.mjs)
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const root = new URL('..', import.meta.url).pathname;
const include = ['index.html', 'manifest.webmanifest', 'icons', 'css', 'js', 'vendor/pdfmake'];
const exts = /\.(html|webmanifest|png|css|js)$/;

function walk(p) {
  const full = join(root, p);
  if (statSync(full).isDirectory()) return readdirSync(full).sort().flatMap(f => walk(join(p, f)));
  return exts.test(p) ? [p] : [];
}

const shipped = include.flatMap(walk);
const hash = createHash('sha256');
for (const f of shipped) hash.update(f + '\0').update(readFileSync(join(root, f))).update('\0');
const version = hash.digest('hex').slice(0, 8);
const files = ['./', ...shipped.map(f => './' + f)];

const current = readFileSync(join(root, 'sw.js'), 'utf8');
const sw = current
  .replace(/const PRECACHE = \[[\s\S]*?\];/, `const PRECACHE = [\n${files.map(f => `  '${f}',`).join('\n')}\n];`)
  .replace(/const CACHE_VERSION = '[^']*';/, `const CACHE_VERSION = '${version}';`);

if (process.argv.includes('--check')) {
  if (sw !== current) {
    console.error('sw.js n’est pas à jour : lancez « node tools/gen-precache.mjs ».');
    process.exit(1);
  }
  console.log(`sw.js à jour (${files.length} fichiers, version ${version})`);
} else {
  writeFileSync(join(root, 'sw.js'), sw);
  console.log(`${files.length} fichiers précachés, CACHE_VERSION = ${version}`);
}
