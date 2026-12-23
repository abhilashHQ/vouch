import type { RunStatus } from '@/lib/types';

const LOOK: Record<RunStatus, { label: string; dot: string }> = {
  queued: { label: 'Queued', dot: 'bg-line-strong' },
  running: { label: 'Working', dot: 'bg-brand-line animate-pulse' },
  waiting: { label: 'Waiting for you', dot: 'bg-wait' },
  succeeded: { label: 'Finished', dot: 'bg-ok' },
  failed: { label: 'Failed', dot: 'bg-bad' },
  error: { label: 'Failed', dot: 'bg-bad' },
  cancelled: { label: 'Stopped', dot: 'bg-line-strong' },
};

export function StatusBadge({ status }: { status: RunStatus }) {
  const { label, dot } = LOOK[status];
  return (
    <span className="inline-flex items-center gap-2 font-medium text-fg">
      <i aria-hidden className={`size-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
