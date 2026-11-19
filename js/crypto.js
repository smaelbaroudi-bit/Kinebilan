// Password-based encryption of JSON backups — WebCrypto only (no external code).
// PBKDF2-SHA256 (random 16-byte salt) -> AES-GCM 256 (random 12-byte IV). Binary fields are base64.
// See docs/ARCHITECTURE.md (V1 → js/crypto.js).

export const KDF_ITERATIONS = 600000;   // OWASP 2023 recommendation for PBKDF2-HMAC-SHA256 (>= 310 000)
const MIN_ITERATIONS = 100000;           // refuse weaker / absurd values found in a file
const MAX_ITERATIONS = 10000000;         // avoid a crafted file freezing the device
const SALT_BYTES = 16;
const IV_BYTES = 12;

function subtle() {
  const s = globalThis.crypto && globalThis.crypto.subtle;
  if (!s) throw new Error('Chiffrement indisponible : ouvrez l’application en HTTPS (connexion sécurisée).');
  return s;
}

// ---- base64 (chunked: large backups must not overflow the call stack) ----
export function bytesToBase64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < u8.length; i += CHUNK) bin += String.fromCharCode.apply(null, u8.subarray(i, i + CHUNK));
  return btoa(bin);
}

export function base64ToBytes(b64) {
  if (typeof b64 !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(b64)) throw new Error('BASE64');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function deriveKey(password, salt, iterations, usage) {
  const s = subtle();
  const material = await s.importKey('raw', new TextEncoder().encode(String(password)), 'PBKDF2', false, ['deriveKey']);
  return s.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    [usage]);
}

/**
 * encryptJSON(obj, password)
 * -> { app:'kinebilan', format:'encrypted', v:1, kdf:'PBKDF2-SHA256', iter, salt, iv, data } (base64 strings)
 */
export async function encryptJSON(obj, password) {
  if (typeof password !== 'string' || !password) throw new Error('Mot de passe requis.');
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(password, salt, KDF_ITERATIONS, 'encrypt');
  const plain = new TextEncoder().encode(JSON.stringify(obj));
  const cipher = await subtle().encrypt({ name: 'AES-GCM', iv, tagLength: 128 }, key, plain);
  return {
    app: 'kinebilan', format: 'encrypted', v: 1, kdf: 'PBKDF2-SHA256', iter: KDF_ITERATIONS,
    salt: bytesToBase64(salt), iv: bytesToBase64(iv), data: bytesToBase64(cipher),
  };
}

/**
 * decryptJSON(envelope, password) -> obj
 * Throws Error('MOT_DE_PASSE') when authentication fails (wrong password or altered file),
 * Error('FORMAT') when the envelope itself is malformed.
 */
export async function decryptJSON(envelope, password) {
  if (!isEncrypted(envelope)) throw new Error('FORMAT');
  const { iter } = envelope;
  if (envelope.v !== 1 || envelope.kdf !== 'PBKDF2-SHA256' || !Number.isInteger(iter)
    || iter < MIN_ITERATIONS || iter > MAX_ITERATIONS) throw new Error('FORMAT');
  let salt, iv, data;
  try {
    salt = base64ToBytes(envelope.salt);
    iv = base64ToBytes(envelope.iv);
    data = base64ToBytes(envelope.data);
  } catch { throw new Error('FORMAT'); }
  if (salt.length < SALT_BYTES || iv.length !== IV_BYTES || data.length < 16) throw new Error('FORMAT');

  const key = await deriveKey(password ?? '', salt, iter, 'decrypt');
  let plain;
  try {
    plain = await subtle().decrypt({ name: 'AES-GCM', iv, tagLength: 128 }, key, data);
  } catch {
    throw new Error('MOT_DE_PASSE');
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(plain));
  } catch {
    throw new Error('FORMAT');
  }
}

/** True for an encrypted backup envelope (whatever its version). */
export function isEncrypted(dump) {
  return !!dump && typeof dump === 'object' && !Array.isArray(dump)
    && dump.app === 'kinebilan' && dump.format === 'encrypted'
    && typeof dump.data === 'string' && typeof dump.salt === 'string' && typeof dump.iv === 'string';
}

/**
 * Simple password strength estimate (no dictionary): length + character variety.
 * -> { score: 0..4, label }
 */
export function passwordStrength(pw) {
  const s = String(pw || '');
  if (!s) return { score: 0, label: '' };
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter(re => re.test(s)).length;
  let score = 0;
  if (s.length >= 8) score++;
  if (s.length >= 12) score++;
  if (s.length >= 16) score++;
  if (classes >= 3) score++;
  if (s.length < 8) score = 0;
  if (/^(.)\1+$/.test(s) || /^(?:0123|1234|azer|qwer|motdepasse|password)/i.test(s)) score = Math.min(score, 1);
  score = Math.min(4, score);
  const label = s.length < 8 ? 'Trop court (8 caractères minimum)'
    : ['Très faible', 'Faible', 'Moyen', 'Bon', 'Excellent'][score];
  return { score, label };
}
