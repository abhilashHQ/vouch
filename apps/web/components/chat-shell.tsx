'use client';

import { ChevronRight, GitBranch, MessageSquare } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { StepKind } from '@/lib/trail';
import type { Run } from '@/lib/types';
import { button } from '@/lib/ui';
import { BrandLogo } from './brand-logo';
import { Review } from './review';
import { Trail } from './trail';

export function ChatShell({
  title,
  repo,
  branch,
  history,
  review,
  children,
}: {
  title: string;
  repo: string | null;
  branch: string | null;
  history: StepKind[];
  /** Null in a chat with no repo: there is nothing to review or commit. */
  review: {
    stats: { files: number; additions: number; deletions: number };
    work: Run | null;
    changes: ReactNode;
    ship: ReactNode;
  } | null;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);

  useEffect(() => {
    const el = scroller.current;
    if (!el || !content.current) return;
    const observer = new ResizeObserver(() => {
      if (pinned.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(content.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <div className={`min-w-0 flex-1 flex-col ${open ? 'hidden lg:flex' : 'flex'}`}>
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-4 text-[13px] leading-5">
          {repo ? (
            <>
              <BrandLogo name="github" size={14} />
              <span className="hidden max-w-[40%] shrink-0 truncate text-muted sm:inline">
                {repo}
              </span>
              <ChevronRight aria-hidden className="hidden size-4 shrink-0 text-faint sm:inline" />
            </>
          ) : (
            <MessageSquare aria-hidden className="size-4 shrink-0 text-faint" />
          )}
          <h1 className="min-w-0 flex-1 truncate font-medium" title={title}>
            {title}
          </h1>
          {repo && branch && (
            <span className="hidden h-6 max-w-40 shrink-0 items-center gap-1.5 rounded-md bg-hover px-2 font-mono text-xs text-muted sm:flex">
              <GitBranch aria-hidden className="size-3.5 shrink-0" />
              <span className="truncate">{branch}</span>
            </span>
          )}
          {review && (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className={`${button('secondary', 'sm')} lg:hidden`}
            >
              Review
            </button>
          )}
        </header>
        {repo && <Trail history={history} />}
        <div
          ref={scroller}
          onScroll={(e) => {
            const el = e.currentTarget;
            pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
          }}
          className="min-h-0 min-w-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]"
        >
          <div ref={content} className="flex min-h-full flex-col">
            {children}
          </div>
        </div>
      </div>
      {review && (
        <aside
          aria-label="Review"
          className={`min-w-0 flex-1 flex-col border-line bg-bg lg:flex lg:w-[420px] lg:flex-none lg:border-l xl:w-[536px] ${open ? 'flex' : 'hidden'}`}
        >
          <Review {...review} onClose={() => setOpen(false)} />
        </aside>
      )}
    </div>
  );
}
