/**
 * Password hashing with PBKDF2-SHA256 via Web Crypto, so it runs unchanged on
 * Cloudflare Workers, Node and the browser-less test runner. Workers cap
 * PBKDF2 at 100,000 iterations, which is the value used here.
 *
 * Stored format: pbkdf2-sha256$<iterations>$<salt b64>$<hash b64>
 */

const ALGORITHM = 'pbkdf2-sha256';
const ITERATIONS = 100_000;
const SALT_BYTES = 16;
const HASH_BITS = 256;

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    HASH_BITS,
  );
  return new Uint8Array(bits);
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

export async function hashPassword(password: string): Promise<string> {
  if (typeof password !== 'string' || password.length < 8) {
    throw new RangeError('Password must be at least 8 characters');
  }
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const hash = await derive(password, salt, ITERATIONS);
  return [ALGORITHM, ITERATIONS, toB64(salt), toB64(hash)].join('$');
}

/** Returns false for wrong passwords and for malformed stored values; never throws on bad input. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    const [algorithm, iterationsText, saltB64, hashB64] = stored.split('$');
    if (algorithm !== ALGORITHM || !iterationsText || !saltB64 || !hashB64) return false;
    const iterations = Number(iterationsText);
    if (!Number.isInteger(iterations) || iterations <= 0) return false;
    const expected = fromB64(hashB64);
    const actual = await derive(password, fromB64(saltB64), iterations);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}
