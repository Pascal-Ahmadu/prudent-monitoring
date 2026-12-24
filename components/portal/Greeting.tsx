'use client';

import { useSyncExternalStore } from 'react';

const BUSINESS_TIMEZONE = 'Africa/Lagos';

function partOfDay(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

function describe(date: Date, timeZone?: string) {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone }).format(date));
  const dayLine = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone }).format(date);
  return { part: partOfDay(hour % 24), dayLine };
}

/** Ticks once a minute so the greeting rolls over without a reload. */
const subscribe = (onChange: () => void) => {
  const id = window.setInterval(onChange, 60_000);
  return () => window.clearInterval(id);
};
const clientMinute = () => Math.floor(Date.now() / 60_000);
const serverMinute = () => null;

/**
 * "Good morning, Name" with today's date. The server snapshot renders in the
 * business time zone (Lagos); once hydrated, the viewer's own clock is used.
 */
export function Greeting({ name, subtitle }: { name: string; subtitle: string }) {
  const minute = useSyncExternalStore(subscribe, clientMinute, serverMinute);
  const state = minute === null ? describe(new Date(), BUSINESS_TIMEZONE) : describe(new Date(minute * 60_000));

  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold leading-8 text-neutral-900 lg:text-[30px] lg:leading-[38px]">
        Good {state.part}, {name}
      </h1>
      <p className="text-base text-neutral-600">
        {subtitle} <span className="text-neutral-400">·</span> {state.dayLine}
      </p>
    </div>
  );
}
