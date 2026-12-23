import { millis } from '@/lib/format';

const LABELS: Record<string, string> = {
  clone: 'Clone the repo',
  cacheKey: 'Read the manifests',
  resume: 'Resume the sandbox',
  sandbox: 'Start the sandbox',
  copy: 'Copy the repo in',
  apply: 'Apply previous turn',
  cacheRestore: 'Restore dependencies',
  install: 'Install dependencies',
  cacheSave: 'Cache dependencies',
  agent: 'Agent',
  verifySandbox: 'Start a clean sandbox',
  verify: 'Run the tests',
  diff: 'Collect the diff',
};

export function Timings({ timings }: { timings: { phase: string; ms: number }[] }) {
  const longest = Math.max(1, ...timings.map((t) => t.ms));
  const total = timings.reduce((n, t) => n + t.ms, 0);

  return (
    <dl className="grid grid-cols-[minmax(0,136px)_minmax(0,1fr)_56px] items-center gap-x-3 gap-y-2 tabular-nums sm:grid-cols-[176px_minmax(0,1fr)_64px]">
      {timings.map(({ phase, ms }) => (
        <div key={phase} className="contents">
          <dt className="truncate">{LABELS[phase] ?? phase}</dt>
          <dd aria-hidden className="h-2 overflow-hidden rounded-xs bg-hover">
            <div
              className="h-full rounded-xs bg-brand-line"
              style={{ width: `${(ms / longest) * 100}%` }}
            />
          </dd>
          <dd className="text-right text-muted">{millis(ms)}</dd>
        </div>
      ))}
      <dt className="font-medium">Total</dt>
      <dd className="col-start-3 text-right font-medium">{millis(total)}</dd>
    </dl>
  );
}
