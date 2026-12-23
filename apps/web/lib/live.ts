import { applyText, replyFrom, streamingReply, type StepTexts, type TextChunk } from './reply';
import type { Approval, LivePhase, LiveRetry, RunEvent, RunningTool, RunStatus } from './types';

export type ActiveRun = {
  id: string;
  status: RunStatus;
  attempt: number;
  events: RunEvent[];
  startedAt: string | null;
};

export type LiveRun = {
  runId: string;
  attempt: number;
  events: RunEvent[];
  /** No worker has picked the turn up yet. */
  queued: boolean;
  /** Paused on an approval the stream hasn't sent yet. */
  waiting: boolean;
  phase: LivePhase | null;
  texts: StepTexts;
  running: RunningTool | null;
  retry: LiveRetry | null;
  approval: Approval | null;
  startedAt: string | null;
  /** When the thing shown as happening now started. */
  since: string | null;
  done: { reply: string | null; finishedAt: string } | null;
};

export type LiveMessage =
  | { type: 'attempt'; data: { attempt: number } }
  | { type: 'phase'; data: LivePhase }
  | { type: 'tool'; data: RunningTool }
  | { type: 'retry'; data: LiveRetry }
  | { type: 'event'; data: RunEvent }
  | { type: 'text'; data: TextChunk }
  | { type: 'approval'; data: Approval }
  | { type: 'end' };

export function openRun(run: ActiveRun): LiveRun {
  return {
    runId: run.id,
    attempt: run.attempt,
    events: run.events,
    queued: run.status === 'queued',
    waiting: run.status === 'waiting',
    phase: null,
    texts: {},
    running: null,
    retry: null,
    approval: null,
    startedAt: run.startedAt,
    since: run.events.at(-1)?.createdAt ?? run.startedAt,
    done: null,
  };
}

/** Applies one message from the turn's stream. `at` is when it arrived. */
export function applyLive(run: LiveRun, message: LiveMessage, at: string): LiveRun {
  const busy = { ...run, queued: false, waiting: false, startedAt: run.startedAt ?? at };
  switch (message.type) {
    case 'attempt':
      return {
        ...run,
        attempt: message.data.attempt,
        events: [],
        queued: false,
        waiting: false,
        phase: null,
        texts: {},
        running: null,
        retry: null,
        approval: null,
        since: at,
      };
    case 'phase':
      return { ...busy, phase: message.data, since: at };
    case 'tool':
      return { ...busy, running: message.data, retry: null, since: at };
    case 'retry':
      return { ...busy, retry: message.data, since: at };
    case 'event': {
      const event = message.data;
      if (run.events.some((e) => e.seq === event.seq)) return run;
      return {
        ...busy,
        events: [...run.events, event],
        running: event.type === 'tool' ? null : run.running,
        retry: null,
        since: at,
      };
    }
    case 'text':
      return { ...busy, texts: applyText(run.texts, message.data), retry: null };
    case 'approval': {
      const next = message.data;
      // The stream repeats a pending approval every few seconds.
      if (next.status === 'pending')
        return run.approval?.id === next.id ? run : { ...busy, approval: next, since: at };
      return { ...busy, approval: run.approval?.id === next.id ? null : run.approval, since: at };
    }
    case 'end':
      return {
        ...run,
        approval: null,
        done: {
          reply: replyFrom(run.events) ?? streamingReply(run.events, run.texts),
          finishedAt: at,
        },
      };
  }
}
