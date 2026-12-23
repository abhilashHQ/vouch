'use client';

import { Circle, CircleAlert, CircleCheck, ShieldAlert, type LucideIcon } from 'lucide-react';
import { plainOutput } from '@/lib/format';
import { testTotal } from '@/lib/ship';
import type { Finding, Run, VerifyResult } from '@/lib/types';
import { panel } from '@/lib/ui';
import { useLiveRun } from './live-run';
import { VerifyRows } from './verify';

const SQUARES = 270;

/** Counts drawn as squares: passed, then failed, then skipped. A square isn't a particular test. */
function Grid({ verify }: { verify: VerifyResult }) {
  const counts = [
    { n: verify.passed ?? 0, cls: 'bg-ok' },
    { n: verify.failed ?? 0, cls: 'bg-bad' },
    { n: verify.skipped ?? 0, cls: 'bg-line-strong' },
  ];
  const total = counts.reduce((sum, c) => sum + c.n, 0);
  const per = Math.max(1, Math.ceil(total / SQUARES));
  return (
    <>
      <div aria-hidden className="grid grid-cols-[repeat(27,minmax(0,1fr))] gap-1">
        {counts.flatMap(({ n, cls }) =>
          Array.from({ length: Math.ceil(n / per) }, (_, i) => (
            <i key={`${cls}${i}`} className={`aspect-square rounded-xs ${cls}`} />
          )),
        )}
      </div>
      <p className="mt-3 text-xs text-muted">
        {per > 1 ? `Each square is about ${per} tests` : 'One square per test'}, grouped by result.
      </p>
    </>
  );
}

function Headline({ value, label }: { value: string; label: string }) {
  return (
    <header className="flex flex-wrap items-baseline justify-between gap-x-4 text-muted">
      <b className="text-[32px] leading-10 font-medium tracking-[-0.03em] text-fg tabular-nums">
        {value}
      </b>
      <span>{label}</span>
    </header>
  );
}

function Tests({ run, testing, working }: { run: Run | null; testing: boolean; working: boolean }) {
  const v = working ? null : run?.verify;
  const box = `${panel} p-4`;
  if (testing) {
    return (
      <div className={box}>
        <Headline value="Running" label={run?.testCommand ?? 'your tests'} />
      </div>
    );
  }
  if (!v) {
    const why = working
      ? 'Your tests run when this turn finishes'
      : !run
        ? 'Your tests run after a turn that changes files'
        : run.status === 'succeeded'
          ? run.diff
            ? 'No test command found'
            : 'Nothing changed to test'
          : 'The turn ended before the tests';
    return (
      <div className={box}>
        <Headline value="Not run" label={why} />
      </div>
    );
  }
  if (v.passed === undefined) {
    return (
      <div className={box}>
        <Headline
          value={v.exitCode === 0 ? 'Passed' : 'Failed'}
          label="The test output had no counts to show"
        />
      </div>
    );
  }
  return (
    <div className={box}>
      <Headline
        value={v.passed.toLocaleString('en-US')}
        label={`of ${testTotal(v).toLocaleString('en-US')} tests passed${v.skipped ? `, ${v.skipped.toLocaleString('en-US')} skipped` : ''}`}
      />
      <div className="mt-3">
        <Grid verify={v} />
      </div>
    </div>
  );
}

const SCANS: { kind: Finding['kind']; label: string; none: string }[] = [
  { kind: 'secret', label: 'Secrets', none: 'None found' },
  { kind: 'workflow', label: 'Workflow edits', none: 'None' },
  { kind: 'test_rewrite', label: 'Rewritten tests', none: 'None' },
  { kind: 'large_file', label: 'Large files', none: 'None' },
];

function Scan({ findings, scan }: { findings: Finding[] | null; scan: (typeof SCANS)[number] }) {
  const hits = findings?.filter((f) => f.kind === scan.kind) ?? [];
  const files = [...new Set(hits.map((f) => f.file))];
  const [Icon, cls]: [LucideIcon, string] = !findings
    ? [Circle, 'text-faint']
    : hits.length === 0
      ? [CircleCheck, 'text-ok']
      : hits[0]!.severity === 'block'
        ? [ShieldAlert, 'text-bad']
        : [CircleAlert, 'text-wait'];
  return (
    <div className="flex h-9 items-center gap-2 border-t border-line px-4 first:border-t-0">
      <Icon aria-hidden className={`size-4 shrink-0 ${cls}`} />
      <span className="shrink-0">{scan.label}</span>
      <span
        title={files.join(', ')}
        className={`ml-auto min-w-0 truncate text-xs text-muted ${files.length ? 'font-mono' : ''}`}
      >
        {!findings
          ? 'Not checked'
          : files.length === 0
            ? scan.none
            : files.length === 1
              ? files[0]
              : `${files.length} files`}
      </span>
    </div>
  );
}

/** What was checked about the latest change. `run` is the last turn allowed to edit files. */
export function ChecksPanel({ run }: { run: Run | null }) {
  const live = useLiveRun();
  const working = !!live && !live.done;
  const testing = working && live.phase?.phase === 'verify' && !live.queued;
  return (
    <>
      <Tests run={run} testing={testing} working={working} />
      {!working && run?.verify && (
        <div className={panel}>
          <VerifyRows run={run} />
        </div>
      )}
      <div className={panel}>
        {SCANS.map((scan) => (
          <Scan key={scan.kind} scan={scan} findings={working ? null : (run?.checks ?? null)} />
        ))}
      </div>
      {!working && run?.verify && run.failureKind === 'tests_failed' && run.failureDetail && (
        <div className={panel}>
          <pre
            tabIndex={0}
            aria-label="Test output"
            className="max-h-[420px] overflow-auto px-4 py-3 font-mono text-xs leading-5"
          >
            {plainOutput(run.failureDetail)}
          </pre>
        </div>
      )}
    </>
  );
}
