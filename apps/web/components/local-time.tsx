'use client';

import { useSyncExternalStore } from 'react';

const never = () => () => {};

/** A clock time in the reader's zone. The server can't know it, so it fills in after hydration. */
export function LocalTime({ iso }: { iso: string }) {
  const text = useSyncExternalStore(
    never,
    () => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
    () => '',
  );
  return (
    <time dateTime={iso} className="font-normal text-muted tabular-nums">
      {text}
    </time>
  );
}
