/**
 * Turns the application layer's precise but terse validation messages into
 * what a form should say. Shared by every modal so wording stays consistent.
 */

import type { ActionState } from '@/lib/server/actions';

export function humanizeFieldError(message: string | undefined): string | undefined {
  if (!message) return undefined;
  if (/expected string to have >=1|Too small/i.test(message)) return 'Required.';
  if (/Invalid option/i.test(message)) return 'Choose one of the options.';
  if (/YYYY-MM-DD|Not a real date/i.test(message)) return 'Enter a date.';
  if (/received NaN|expected number/i.test(message)) return 'Enter a number.';
  if (/must not be before/i.test(message)) return 'End date must not be before the start date.';
  return message;
}

/** Field error for `name`, falling back to `alias` (e.g. a naira field whose schema name is in kobo). */
export function fieldError(state: ActionState, pending: boolean, name: string, alias?: string): string | undefined {
  if (pending) return undefined;
  return humanizeFieldError(state.fieldErrors?.[name] ?? (alias ? state.fieldErrors?.[alias] : undefined));
}

/** For a field validated as a bare string (its emptiness comes back as a root issue), report it on the field. */
export function requiredFieldError(state: ActionState, pending: boolean, name: string): string | undefined {
  if (pending) return undefined;
  return state.fieldErrors?.[name] ?? (state.issues?.some((i) => /Too small|>=1 characters/.test(i)) ? 'Required.' : undefined);
}
