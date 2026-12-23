'use client';

import { stepKinds, type StepKind } from '@/lib/trail';
import { useLiveRun } from './live-run';

const FILL: Record<StepKind, string> = {
  read: 'bg-line-strong',
  edit: 'bg-brand-line',
  run: 'bg-brass',
  bad: 'bg-bad',
  denied: 'bg-faint',
  passed: 'bg-ok',
  now: 'bg-brand-line animate-pulse',
  wait: 'bg-wait',
};
const LEGEND: [StepKind, string][] = [
  ['read', 'Read'],
  ['edit', 'Edit'],
  ['run', 'Run'],
];
const MIN = 24;
const MAX = 60;

/** One block per step the agent took in this chat. The newest are kept when they don't all fit. */
export function Trail({ history }: { history: StepKind[] }) {
  const live = useLiveRun();
  const flying = live && !live.done ? live : null;
  const kinds = [...history, ...(live ? stepKinds(live.events) : [])];
  const count = kinds.filter((k) => k !== 'passed').length;
  if (flying && !flying.queued) kinds.push(flying.approval || flying.waiting ? 'wait' : 'now');
  const shown = kinds.slice(-MAX);

  return (
    <div className="flex h-10 shrink-0 items-center gap-4 border-b border-line px-4 text-xs whitespace-nowrap text-muted">
      <div aria-hidden className="flex min-w-0 flex-1 gap-0.5">
        {Array.from({ length: Math.max(MIN, shown.length) }, (_, i) => (
          <i
            key={i}
            className={`h-3 min-w-0 flex-1 rounded-xs ${shown[i] ? FILL[shown[i]] : 'bg-hover'}`}
          />
        ))}
      </div>
      <span className="tabular-nums">
        {count === 0 ? 'No steps yet' : `${count} step${count === 1 ? '' : 's'}`}
      </span>
      <span aria-hidden className="hidden gap-3 min-[1380px]:flex">
        {LEGEND.map(([kind, label]) => (
          <span key={kind} className="flex items-center gap-1.5">
            <i className={`size-2 rounded-xs ${FILL[kind]}`} />
            {label}
          </span>
        ))}
      </span>
    </div>
  );
}
