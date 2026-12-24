import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '@/lib/auth/password';

describe('hashPassword', () => {
  it('produces the documented format with 100k iterations', async () => {
    const stored = await hashPassword('correct horse battery');
    const [algorithm, iterations, salt, hash] = stored.split('$');
    expect(algorithm).toBe('pbkdf2-sha256');
    expect(Number(iterations)).toBe(100_000);
    expect(salt.length).toBeGreaterThan(0);
    expect(hash.length).toBeGreaterThan(0);
  });

  it('salts: hashing the same password twice gives different strings', async () => {
    const a = await hashPassword('correct horse battery');
    const b = await hashPassword('correct horse battery');
    expect(a).not.toBe(b);
  });

  it('rejects short passwords', async () => {
    await expect(hashPassword('short')).rejects.toThrow();
  });
});

describe('verifyPassword', () => {
  it('accepts the right password and rejects the wrong one', async () => {
    const stored = await hashPassword('correct horse battery');
    expect(await verifyPassword('correct horse battery', stored)).toBe(true);
    expect(await verifyPassword('correct horse batteri', stored)).toBe(false);
  });

  it('returns false, not an error, for malformed stored values', async () => {
    expect(await verifyPassword('anything', '')).toBe(false);
    expect(await verifyPassword('anything', 'bcrypt$x$y$z')).toBe(false);
    expect(await verifyPassword('anything', 'pbkdf2-sha256$notanumber$abc$def')).toBe(false);
    expect(await verifyPassword('anything', 'pbkdf2-sha256$1000$%%%$def')).toBe(false);
  });
});
