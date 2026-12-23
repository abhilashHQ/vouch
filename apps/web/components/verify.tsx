import { CircleCheck, ShieldCheck, ShieldX, X } from 'lucide-react';
import { millis, plainOutput } from '@/lib/format';
import { testTotal } from '@/lib/ship';
import type { Run } from '@/lib/types';
import { card } from '@/lib/ui';

export function VerifyRows({ run }: { run: Run }) {
  const v = run.verify!;
  const box = run.timings?.find((t) => t.phase === 'verifySandbox');
  const ok = v.exitCode === 0;
  const Icon = ok ? CircleCheck : X;
  const row = 'flex h-9 items-center gap-2 border-t border-line px-4 first:border-t-0';
  return (
    <>
      <div className={row}>
        <CircleCheck
          aria-hidden
          className={`size-4 shrink-0 ${v.clean ? 'text-ok' : 'text-faint'}`}
        />
        <span className="min-w-0 flex-1 truncate">
          {v.clean ? 'Fresh sandbox with only this diff' : "Ran in the agent's own sandbox"}
        </span>
        {v.clean && box && (
          <span className="text-xs text-muted tabular-nums">{millis(box.ms)}</span>
        )}
      </div>
      <div className={row}>
        <Icon aria-hidden className={`size-4 shrink-0 ${ok ? 'text-ok' : 'text-bad'}`} />
        <span className="min-w-0 flex-1 truncate font-mono text-xs">{v.command}</span>
        <span className="shrink-0 text-xs text-muted tabular-nums">
          {!ok && (v.failed ? `${v.failed} failed, ` : `exit ${v.exitCode}, `)}
          {millis(v.ms)}
        </span>
      </div>
    </>
  );
}

export function Verify({ run }: { run: Run }) {
  const v = run.verify;
  if (!v || run.mode === 'plan') return null;
  const ok = v.exitCode === 0;
  const Icon = ok ? ShieldCheck : ShieldX;
  return (
    <section className={`${card} ${ok ? '' : '!border-bad/45'}`}>
      <h3 className="flex min-h-11 items-center gap-2 px-4 py-3 font-medium">
        <Icon aria-hidden className={`size-4 shrink-0 ${ok ? 'text-ok' : 'text-bad'}`} />
        <span className="min-w-0 flex-1">
          {!ok
            ? 'The tests fail after this change'
            : v.clean
              ? 'Passed on a clean copy'
              : 'The tests passed'}
        </span>
        {v.passed !== undefined && (
          <span className="shrink-0 font-normal text-muted tabular-nums">
            {v.passed.toLocaleString('en-US')} of {testTotal(v).toLocaleString('en-US')}
          </span>
        )}
      </h3>
      <div className="border-t border-line">
        <VerifyRows run={run} />
      </div>
      {!ok && run.failureDetail && (
        <pre
          tabIndex={0}
          className="max-h-64 overflow-auto border-t border-line bg-code px-4 py-3 font-mono text-xs leading-5"
        >
          {plainOutput(run.failureDetail)}
        </pre>
      )}
    </section>
  );
}
