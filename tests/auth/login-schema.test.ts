import { describe, expect, it } from 'vitest';
import { parseLoginForm } from '@/lib/auth/login-schema';

const form = (fields: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};

describe('parseLoginForm', () => {
  it('accepts a valid submission and normalises the email', () => {
    const result = parseLoginForm(form({ email: '  Investor.A@Prudent.TEST ', password: 'InvestorA!2026' }));
    expect(result).toEqual({ ok: true, data: { email: 'investor.a@prudent.test', password: 'InvestorA!2026' } });
  });

  it('reports a missing email and keeps the password out of the returned state', () => {
    const result = parseLoginForm(form({ email: '', password: 'secret123' }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state.fieldErrors?.email).toBe('Enter your email address');
    expect(result.state.fieldErrors?.password).toBeUndefined();
    expect(JSON.stringify(result.state)).not.toContain('secret123');
  });

  it('reports an invalid email format', () => {
    const result = parseLoginForm(form({ email: 'not-an-email', password: 'x' }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state.fieldErrors?.email).toBe('Enter a valid email address');
    expect(result.state.email).toBe('not-an-email');
  });

  it('reports a missing password', () => {
    const result = parseLoginForm(form({ email: 'a@b.co', password: '' }));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.state.fieldErrors?.password).toBe('Enter your password');
  });

  it('treats absent fields as empty strings rather than throwing', () => {
    const result = parseLoginForm(new FormData());
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.state.fieldErrors ?? {}).sort()).toEqual(['email', 'password']);
  });
});
