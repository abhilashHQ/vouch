'use client';

import { LoaderCircle, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { APP_NAME } from '@/lib/brand';
import { elapsed } from '@/lib/format';
import type { LiveRun } from '@/lib/live';
import { streamingReply } from '@/lib/reply';
import { describeRetry, describeRunning, type StepLabel } from '@/lib/steps';
import type { LivePhase } from '@/lib/types';
import { card } from '@/lib/ui';
import { ApprovalCard } from './approval-card';
import { useLiveRun } from './live-run';
import { MarkdownText } from './markdown';
import { WorkLog } from './work-log';

const PHASES: Record<LivePhase['phase'], string> = {
  clone: 'Cloning the repository',
  sandbox: 'Starting the sandbox',
  restore: 'Restoring earlier changes',
  setup: 'Installing dependencies',
  agent: 'Thinking',
  verify: 'Testing the change',
};

function activity({ events, phase, running, retry, queued, waiting }: LiveRun): StepLabel {
  if (queued) return { verb: 'Waiting for a worker' };
  if (waiting) return { verb: 'Waiting for you' };
  if (retry) return { verb: `${describeRetry(retry.kind)}, try ${retry.n + 1} of ${retry.of}` };
  if (running) return describeRunning(running);
  if (phase?.phase === 'setup' && phase.detail === 'cache') {
    return { verb: 'Restoring cached dependencies' };
  }
  if (phase?.phase === 'sandbox' && phase.detail === 'resume') {
    return { verb: 'Resuming the sandbox' };
  }
  if (phase && phase.phase !== 'agent') {
    return {
      verb: PHASES[phase.phase],
      ...(phase.phase === 'setup' && phase.detail ? { target: phase.detail } : {}),
    };
  }
  return { verb: events.length > 0 || phase ? 'Thinking' : 'Starting' };
}

function Ticker({ since }: { since: string }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const tick = () => setText(elapsed(since, null));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [since]);
  return <span className="ml-auto shrink-0 text-muted tabular-nums">{text}</span>;
}

export function Now({ label, since }: { label: StepLabel; since: string | null }) {
  return (
    <p className="flex h-7 items-center gap-2 text-[13px] leading-5">
      <i aria-hidden className="pulse mx-1 size-2 shrink-0 rounded-full bg-brand-line" />
      <span role="status" className="min-w-0 truncate">
        {label.verb}
        {label.target && <span className="ml-1.5 font-mono text-xs">{label.target}</span>}
      </span>
      {since && <Ticker since={since} />}
    </p>
  );
}

function Testing({ command, since }: { command: string | null; since: string | null }) {
  return (
    <section className={card}>
      <h3 className="flex h-11 items-center gap-2 px-4 font-medium">
        <ShieldCheck aria-hidden className="size-4 shrink-0" />
        Testing the change
      </h3>
      <p role="status" className="flex h-9 items-center gap-2 border-t border-line px-4">
        <LoaderCircle aria-hidden className="size-4 shrink-0 animate-spin text-faint" />
        <span className={`truncate ${command ? 'font-mono text-xs' : ''}`}>
          {command ?? 'Running your tests'}
        </span>
        {since && <Ticker since={since} />}
      </p>
    </section>
  );
}

/** The turn in flight: its steps, what it's doing now, what it's asking, the reply as it streams. */
export function LiveTurn({ command }: { command: string | null }) {
  const live = useLiveRun();
  if (!live) return null;

  if (live.done) {
    return (
      <>
        <WorkLog
          events={live.events}
          active={false}
          startedAt={live.startedAt}
          finishedAt={live.done.finishedAt}
          reply={live.done.reply}
        />
        {live.done.reply && <MarkdownText>{live.done.reply}</MarkdownText>}
      </>
    );
  }

  const reply = streamingReply(live.events, live.texts);
  const testing = live.phase?.phase === 'verify' && !live.queued;
  return (
    <>
      <WorkLog
        events={live.events}
        active
        startedAt={live.startedAt}
        finishedAt={null}
        reply={reply}
      />
      {reply && <MarkdownText>{reply}</MarkdownText>}
      {live.approval ? (
        <ApprovalCard key={live.approval.id} approval={live.approval} />
      ) : testing ? (
        <Testing command={command} since={live.since} />
      ) : (
        !reply && <Now label={activity(live)} since={live.since} />
      )}
      <span className="sr-only">{APP_NAME} is working on this turn.</span>
    </>
  );
}
