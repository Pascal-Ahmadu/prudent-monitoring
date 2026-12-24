/**
 * Helpers for server actions: a uniform form state and a translation from
 * application-layer errors into messages the UI can show. Unknown errors are
 * logged and reported generically so nothing internal leaks to the browser.
 */

import 'server-only';
import { AccessDeniedError, AppError, InvalidTransitionError, NotFoundError, ValidationError } from '@/lib/app/contract';

export interface ActionState {
  ok?: boolean;
  message?: string;
  issues?: string[];
  /** Field-level messages keyed by input name, derived from zod issue paths. */
  fieldErrors?: Record<string, string>;
  /** Echo of submitted values so a failed submit does not wipe the form. */
  values?: Record<string, string>;
}

export const idle: ActionState = {};

export function stateFromError(error: unknown, values?: Record<string, string>): ActionState {
  if (error instanceof ValidationError) {
    const fieldErrors: Record<string, string> = {};
    const issues: string[] = [];
    for (const issue of error.issues) {
      const [path, ...rest] = issue.split(': ');
      const message = rest.join(': ');
      if (path && path !== '(root)' && message && !fieldErrors[path]) fieldErrors[path] = message;
      else issues.push(issue);
    }
    return { ok: false, message: 'Please correct the highlighted fields.', fieldErrors, issues, values };
  }
  if (error instanceof InvalidTransitionError) return { ok: false, message: error.message, values };
  if (error instanceof NotFoundError) return { ok: false, message: 'That record could not be found.', values };
  if (error instanceof AccessDeniedError) return { ok: false, message: 'You are not allowed to do that.', values };
  if (error instanceof AppError) return { ok: false, message: error.message, values };
  console.error(JSON.stringify({ event: 'action.failed', error: String(error) }));
  return { ok: false, message: 'Something went wrong. Please try again.', values };
}

/** Reads the string fields of a FormData into a plain object (for echoing back). */
export function formValues(formData: FormData, keys: readonly string[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of keys) {
    const v = formData.get(k);
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

export function optionalNumber(formData: FormData, key: string): number | null {
  const raw = formData.get(key);
  if (raw === null || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : Number.NaN;
}

export function requiredNumber(formData: FormData, key: string): number {
  const n = optionalNumber(formData, key);
  return n === null ? Number.NaN : n;
}

export const str = (formData: FormData, key: string): string => String(formData.get(key) ?? '').trim();
