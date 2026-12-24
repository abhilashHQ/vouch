import { FileDiff, GitCommitHorizontal } from 'lucide-react';
import { APP_NAME } from '@/lib/brand';
import type { FileDiff as File } from '@/lib/diff';
import type { Commit } from '@/lib/types';
import { panel } from '@/lib/ui';
import { DiffView } from './diff-view';
import { FileTag } from './file-tag';

export function Counts({ add, del }: { add: number; del: number }) {
  return (
    <span className="shrink-0 font-mono text-xs whitespace-nowrap tabular-nums">
      <span className="text-ok">+{add}</span>
      {del > 0 && <span className="text-bad"> −{del}</span>}
    </span>
  );
}

/** Five squares split between added and removed lines, like GitHub's. */
function Squares({ add, del }: { add: number; del: number }) {
  const green = add + del === 0 ? 0 : Math.round((5 * add) / (add + del));
  return (
    <span aria-hidden className="hidden gap-0.5 sm:flex">
      {[0, 1, 2, 3, 4].map((i) => (
        <i
          key={i}
          className={`size-2 rounded-xs ${add + del === 0 ? 'bg-line-strong' : i < green ? 'bg-ok' : 'bg-bad'}`}
        />
      ))}
    </span>
  );
}

export function Stats({ items }: { items: [value: string, label: string][] }) {
  return (
    <dl
      className={`${panel} grid ${items.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}
    >
      {items.map(([value, label]) => (
        <div
          key={label}
          className="flex min-w-0 flex-col-reverse border-line p-3 not-first:border-l max-sm:nth-3:nth-last-2:border-l-0"
        >
          <dt className="text-xs text-muted">{label}</dt>
          <dd className="text-xl leading-7 font-medium tracking-[-0.02em] tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Commits({ commits, repoUrl }: { commits: Commit[]; repoUrl: string }) {
  const repo = repoUrl.replace(/\.git$/, '');
  return (
    <ol aria-label="Commits" className={panel}>
      {commits.map((c) => (
        <li
          key={c.id}
          className="flex h-10 items-center gap-2 border-t border-line px-3 first:border-t-0"
        >
          <GitCommitHorizontal aria-hidden className="size-4 shrink-0 text-faint" />
          <span className="min-w-0 flex-1 truncate" title={c.message}>
            {c.message.split('\n')[0]}
          </span>
          {c.sha ? (
            <a
              href={repo.startsWith('https://github.com/') ? `${repo}/commit/${c.sha}` : undefined}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-6 items-center font-mono text-xs text-muted hover:text-fg"
            >
              {c.sha.slice(0, 7)}
            </a>
          ) : (
            <span className="text-xs text-muted">Not pushed</span>
          )}
        </li>
      ))}
    </ol>
  );
}

export function Files({ files }: { files: File[] }) {
  return files.map((f) => (
    <details key={f.path} open className={`${panel} group/file`}>
      <summary className="flex h-9 cursor-pointer list-none items-center gap-2 px-3 text-xs group-open/file:border-b group-open/file:border-line hover:bg-hover">
        <FileTag path={f.path} />
        <span className="min-w-0 flex-1 truncate font-mono" title={f.path}>
          {f.path}
        </span>
        {f.isNew && <span className="text-faint">New</span>}
        <Squares add={f.additions} del={f.deletions} />
        <Counts add={f.additions} del={f.deletions} />
      </summary>
      <DiffView diff={f.hunks} path={f.path} />
    </details>
  ));
}

export function Changes({
  files,
  commits,
  repoUrl,
}: {
  files: File[];
  commits: Commit[];
  repoUrl: string;
}) {
  if (files.length === 0 && commits.length === 0) {
    return (
      <div className="grid h-60 place-content-center justify-items-center gap-1 rounded-lg border border-dashed border-line-strong px-6 text-center text-muted">
        <FileDiff aria-hidden className="size-4" />
        <p className="mt-2 font-medium text-fg">No changes yet</p>
        <p>Files {APP_NAME} edits in this chat show up here.</p>
      </div>
    );
  }
  const lines = files.reduce((n, f) => n + f.additions + f.deletions, 0);
  const fresh = files.filter((f) => f.isNew).length;
  return (
    <>
      {files.length > 0 && (
        <Stats
          items={[
            [String(files.length), files.length === 1 ? 'file' : 'files'],
            [String(lines), lines === 1 ? 'line changed' : 'lines changed'],
            [String(fresh), fresh === 1 ? 'new file' : 'new files'],
          ]}
        />
      )}
      {commits.length > 0 && <Commits commits={commits} repoUrl={repoUrl} />}
      <Files files={files} />
    </>
  );
}
