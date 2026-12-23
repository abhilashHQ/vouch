import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { card } from '@/lib/ui';

/** A card in the thread that says what stopped or what needs a look. */
export function Note({
  tone,
  Icon,
  title,
  children,
}: {
  tone: 'bad' | 'wait';
  Icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  const [text, line] =
    tone === 'bad' ? ['text-bad', '!border-bad/45'] : ['text-wait', '!border-wait/45'];
  return (
    <section className={`${card} ${line}`}>
      <h3 className="flex min-h-11 items-center gap-2 px-4 py-3 font-medium">
        <Icon aria-hidden className={`size-4 shrink-0 ${text}`} />
        {title}
      </h3>
      {children && <div className="grid grid-cols-1 gap-3 px-4 pb-4 text-muted">{children}</div>}
    </section>
  );
}

export function Output({ children, className = '' }: { children: string; className?: string }) {
  return (
    <pre
      tabIndex={0}
      className={`overflow-auto rounded-lg bg-code px-3 py-2.5 font-mono text-xs leading-5 text-fg ${className}`}
    >
      {children}
    </pre>
  );
}
