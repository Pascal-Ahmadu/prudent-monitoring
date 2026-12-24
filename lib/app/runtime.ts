/**
 * Clock and id implementations for the application ports.
 * Production uses the system clock and random UUIDs; tests and the seed
 * generator use fixed, sequential values for reproducible output.
 */

import type { Clock, IdGenerator } from './ports';
import type { MutableClock } from '@/lib/seed/seed';

export const systemClock: Clock = {
  now: () => new Date().toISOString(),
};

export const randomIds: IdGenerator = {
  next: (prefix) => `${prefix}-${crypto.randomUUID()}`,
};

export class FixedClock implements MutableClock {
  constructor(private iso: string) {}

  now(): string {
    return this.iso;
  }

  set(iso: string): void {
    this.iso = iso;
  }
}

export class SequentialIds implements IdGenerator {
  private readonly counters = new Map<string, number>();

  next(prefix: string): string {
    const n = (this.counters.get(prefix) ?? 0) + 1;
    this.counters.set(prefix, n);
    return `${prefix}-${n}`;
  }
}
