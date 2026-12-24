import type { RunStatus } from '@/lib/types';

export const STATUS: Record<RunStatus | 'none', { dot: string; label: string }> = {
  queued: { dot: 'bg-faint', label: 'Queued' },
  running: { dot: 'bg-brand-line animate-pulse', label: 'Working' },
  waiting: { dot: 'bg-wait animate-pulse', label: 'Waiting for you' },
  succeeded: { dot: 'bg-ok', label: 'Done' },
  failed: { dot: 'bg-wait', label: 'Needs you' },
  error: { dot: 'bg-bad', label: 'Errored' },
  cancelled: { dot: 'bg-faint', label: 'Cancelled' },
  none: { dot: 'bg-faint', label: 'Idle' },
};

export function StatusDot({
  status,
  className = '',
}: {
  status: RunStatus | null;
  className?: string;
}) {
  const s = STATUS[status ?? 'none'];
  return (
    <i
      role="img"
      aria-label={s.label}
      title={s.label}
      className={`block size-1.5 shrink-0 rounded-full ${s.dot} ${className}`}
    />
  );
}
