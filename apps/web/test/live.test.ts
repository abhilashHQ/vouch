import { describe, expect, it } from 'vitest';
import { applyLive, openRun, type LiveMessage, type LiveRun } from '../lib/live';
import type { Approval } from '../lib/types';
import { tool } from './helpers';

const AT = '2026-01-01T00:00:10Z';
const start = (over = {}) =>
  openRun({ id: 'r', status: 'running', attempt: 1, events: [], startedAt: null, ...over });
const play = (run: LiveRun, ...messages: LiveMessage[]) =>
  messages.reduce((r, m) => applyLive(r, m, AT), run);
const approval = (status: Approval['status'], id = 'a'): LiveMessage => ({
  type: 'approval',
  data: { id, tool: 'run_command', args: { command: 'ls' }, status },
});

describe('applyLive', () => {
  it('leaves the queue on the first message', () => {
    const run = play(start({ status: 'queued' }), {
      type: 'phase',
      data: { phase: 'clone', detail: null },
    });
    expect(run).toMatchObject({ queued: false, startedAt: AT, phase: { phase: 'clone' } });
  });

  it('ignores an event it already has', () => {
    const run = start({ events: [tool(1, 'grep')] });
    expect(play(run, { type: 'event', data: tool(1, 'grep') })).toBe(run);
  });

  it('clears the running tool and the retry once a tool finishes', () => {
    const run = play(
      start(),
      { type: 'tool', data: { step: 1, name: 'grep' } },
      { type: 'retry', data: { n: 1, of: 5, kind: 'overloaded', delayMs: 10 } },
      { type: 'event', data: tool(1, 'grep') },
    );
    expect(run).toMatchObject({ running: null, retry: null });
    expect(run.events).toHaveLength(1);
  });

  it('starts over when another worker takes the turn', () => {
    const run = play(
      start({ events: [tool(1, 'grep')] }),
      { type: 'text', data: { step: 2, offset: 0, text: 'hi' } },
      { type: 'attempt', data: { attempt: 2 } },
    );
    expect(run).toMatchObject({ attempt: 2, events: [], texts: {}, approval: null });
  });

  it('keeps one approval while the stream repeats it, and drops it once decided', () => {
    const waiting = play(start({ status: 'waiting' }), approval('pending'));
    expect(waiting).toMatchObject({ waiting: false, approval: { id: 'a' } });
    expect(play(waiting, approval('pending'))).toBe(waiting);
    expect(play(waiting, approval('denied')).approval).toBeNull();
  });

  it('keeps a newer approval when an older one is decided late', () => {
    const run = play(start(), approval('pending', 'b'), approval('allowed', 'a'));
    expect(run.approval?.id).toBe('b');
  });

  it('shows the streamed reply at the end', () => {
    const run = play(
      start(),
      { type: 'text', data: { step: 1, offset: 0, text: 'All done.' } },
      { type: 'end' },
    );
    expect(run.done).toEqual({ reply: 'All done.', finishedAt: AT });
  });
});
