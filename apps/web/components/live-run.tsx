'use client';

import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { applyLive, openRun, type ActiveRun, type LiveMessage, type LiveRun } from '@/lib/live';

const TYPES = ['attempt', 'phase', 'tool', 'retry', 'event', 'text', 'approval'] as const;

const LiveContext = createContext<LiveRun | null>(null);

/** The turn in flight, or null. Everything on the chat screen reads the same stream through this. */
export const useLiveRun = () => useContext(LiveContext);

export function LiveRunProvider({ run, children }: { run: ActiveRun | null; children: ReactNode }) {
  const router = useRouter();
  const [live, setLive] = useState(() => (run ? openRun(run) : null));
  const [retry, setRetry] = useState(0);
  const current = live?.runId === run?.id ? live : run ? openRun(run) : null;
  if (current !== live) setLive(current);

  const runId = run?.id;
  const cursor = useRef({ runId: '', attempt: 0, after: -1 });
  const asked = useRef('');

  useEffect(() => {
    if (!run) return;
    if (cursor.current.runId !== run.id) {
      cursor.current = { runId: run.id, attempt: run.attempt, after: run.events.at(-1)?.seq ?? -1 };
    }
    const { attempt, after } = cursor.current;
    const source = new EventSource(`/api/runs/${run.id}/stream?attempt=${attempt}&after=${after}`);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const apply = (message: LiveMessage) =>
      setLive((l) => l && applyLive(l, message, new Date().toISOString()));

    for (const type of TYPES) {
      source.addEventListener(type, (e) => {
        const message = { type, data: JSON.parse(e.data) } as LiveMessage;
        if (message.type === 'attempt') {
          cursor.current = { ...cursor.current, attempt: message.data.attempt, after: -1 };
        }
        if (message.type === 'event') {
          cursor.current = { ...cursor.current, after: message.data.seq };
        }
        apply(message);
        // The sidebar lists this chat under "Needs you" while it waits.
        if (message.type === 'approval') {
          const { id, status } = message.data;
          if (asked.current === `${id}:${status}`) return;
          asked.current = `${id}:${status}`;
          router.refresh();
        }
      });
    }
    source.addEventListener('end', () => {
      source.close();
      apply({ type: 'end' });
      router.refresh();
    });
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED)
        timer = setTimeout(() => setRetry((n) => n + 1), 3000);
    };

    return () => {
      clearTimeout(timer);
      source.close();
    };
    // A refresh hands over a new `run` object for the same turn; the open stream already has it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, retry, router]);

  return <LiveContext value={current}>{children}</LiveContext>;
}
