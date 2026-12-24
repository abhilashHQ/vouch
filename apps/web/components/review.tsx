'use client';

import { Check, X } from 'lucide-react';
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { blocks } from '@/lib/ship';
import { touchedFiles } from '@/lib/tools';
import type { Run } from '@/lib/types';
import { panel, tool } from '@/lib/ui';
import { Counts } from './changes';
import { ChecksPanel } from './checks-panel';
import { FileTag } from './file-tag';
import { useLiveRun } from './live-run';

type Tab = 'changes' | 'checks';
const TABS: Tab[] = ['changes', 'checks'];

function Touched({ files }: { files: string[] }) {
  return (
    <section className={panel}>
      <h3 className="flex min-h-9 items-center px-3 py-2">
        Edited so far this turn. The diff is ready when the turn finishes.
      </h3>
      <ul>
        {files.map((path) => (
          <li
            key={path}
            className="flex h-9 items-center gap-2 border-t border-line px-3 font-mono text-xs"
          >
            <FileTag path={path} />
            <span className="truncate">{path}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Review({
  stats,
  work,
  changes,
  ship,
  onClose,
}: {
  stats: { files: number; additions: number; deletions: number };
  work: Run | null;
  changes: ReactNode;
  ship: ReactNode;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<Tab>('changes');
  const live = useLiveRun();
  const settled = !live || live.done ? work : null;
  const touched = live && !live.done ? touchedFiles(live.events) : [];
  const bad =
    settled && (settled.failureKind === 'tests_failed' || blocks(settled.checks ?? []).length > 0);
  const good = settled?.verify?.exitCode === 0 && !bad;

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + 1) % TABS.length]!;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <>
      <div className="flex h-12 shrink-0 items-center gap-1 border-b border-line pr-4 pl-2.5">
        <div role="tablist" aria-label="Review" onKeyDown={onKey} className="flex flex-1 gap-1">
          {TABS.map((t) => (
            <button
              key={t}
              id={`tab-${t}`}
              type="button"
              role="tab"
              aria-selected={tab === t}
              aria-controls="review-panel"
              tabIndex={tab === t ? 0 : -1}
              onClick={() => setTab(t)}
              className="flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-muted hover:text-fg aria-selected:bg-active aria-selected:text-fg"
            >
              {t === 'changes' ? 'Changes' : 'Checks'}
              {t === 'changes' ? (
                stats.files > 0 && (
                  <span className="font-normal text-muted tabular-nums">{stats.files}</span>
                )
              ) : bad ? (
                <X aria-label="Something failed" className="size-4 text-bad" />
              ) : (
                good && <Check aria-label="Passed" className="size-4 text-ok" />
              )}
            </button>
          ))}
        </div>
        {stats.files > 0 && <Counts add={stats.additions} del={stats.deletions} />}
        <button
          type="button"
          onClick={onClose}
          className={`${tool} -mr-1.5 ml-1 lg:hidden`}
          aria-label="Back to the chat"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="flex min-h-full flex-col">
          <div
            id="review-panel"
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
            className="grid flex-1 grid-cols-1 content-start gap-4 p-4"
          >
            {tab === 'changes' ? (
              <>
                {touched.length > 0 && <Touched files={touched} />}
                {(touched.length === 0 || stats.files > 0) && changes}
              </>
            ) : (
              <ChecksPanel run={work} />
            )}
          </div>
          {ship}
        </div>
      </div>
    </>
  );
}
