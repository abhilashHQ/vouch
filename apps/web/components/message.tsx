import { ClipboardList } from 'lucide-react';
import { APP_NAME } from '@/lib/brand';
import { LocalTime } from './local-time';
import { Mark } from './mark';

export function Ask({ text, plan }: { text: string; plan: boolean }) {
  return (
    <div className="ml-auto grid max-w-[min(480px,90%)] justify-items-end gap-1">
      {plan && (
        <span className="flex items-center gap-1 text-xs text-muted">
          <ClipboardList aria-hidden className="size-3" /> Plan, read only
        </span>
      )}
      <p className="rounded-xl bg-brand-soft px-3.5 py-2.5 [overflow-wrap:anywhere] whitespace-pre-wrap">
        {text}
      </p>
    </div>
  );
}

export function Who({ at }: { at: string | null }) {
  return (
    <p className="flex items-center gap-2 text-[13px] leading-5 font-medium">
      <span className="grid size-6 place-items-center rounded-md bg-fg text-bg">
        <Mark size={16} />
      </span>
      {APP_NAME}
      {at && <LocalTime iso={at} />}
    </p>
  );
}
