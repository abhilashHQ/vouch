import { ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSession, runEventsFor } from '@/lib/api';
import { parseDiff } from '@/lib/diff';
import { repoName, tokens } from '@/lib/format';
import { publishing, shipState } from '@/lib/ship';
import { stepKinds, type StepKind } from '@/lib/trail';
import { ACTIVE, type Run, type RunEvent, type Session } from '@/lib/types';
import { card } from '@/lib/ui';
import { AutoRefresh } from './auto-refresh';
import { BrandLogo } from './brand-logo';
import { Changes } from './changes';
import { ChatShell } from './chat-shell';
import { Checks } from './checks';
import { Composer } from './composer';
import { CopyButton } from './copy-button';
import { LiveRunProvider } from './live-run';
import { LiveTurn } from './live-turn';
import { Ask, Who } from './message';
import { Outcome } from './outcome';
import { PendingTurn, PendingTurnProvider } from './pending-turn';
import { Prose } from './prose';
import { ShipBar } from './ship-bar';
import { Verify } from './verify';
import { WorkLog } from './work-log';

function Turn({
  run,
  events,
  work,
  fixable,
}: {
  run: Run;
  events: RunEvent[];
  /** The checks cover the whole chat's diff, so only the newest working turn shows them. */
  work: boolean;
  fixable: boolean;
}) {
  const active = ACTIVE.includes(run.status);
  const plan = run.mode === 'plan' && !!run.repoUrl;
  return (
    <li className="grid grid-cols-1 gap-4">
      <Ask text={run.task} plan={plan} />
      <Who at={run.startedAt} />
      {active ? (
        <LiveTurn command={run.testCommand} />
      ) : (
        <>
          <WorkLog
            events={events}
            active={false}
            startedAt={run.startedAt}
            finishedAt={run.finishedAt}
            reply={run.summary}
          />
          {run.summary && (
            <div className={plan ? 'plan' : ''}>
              <Prose>{run.summary}</Prose>
            </div>
          )}
          <Verify run={run} />
          <Outcome run={run} />
          {work && <Checks run={run} fixable={fixable} />}
          <div className="flex h-6 items-center gap-3 text-xs text-muted">
            <span className="tabular-nums">
              {run.steps} step{run.steps === 1 ? '' : 's'},{' '}
              {tokens(run.inputTokens + run.outputTokens)} tokens
            </span>
            <Link
              href={`/runs/${run.id}`}
              className="inline-flex h-6 items-center underline decoration-line-strong underline-offset-[3px] hover:text-fg"
            >
              Inspect
            </Link>
            {run.summary && <CopyButton text={run.summary} />}
          </div>
        </>
      )}
    </li>
  );
}

function PullRequest({ session }: { session: Session }) {
  return (
    <a
      href={session.prUrl!}
      target="_blank"
      rel="noreferrer"
      className={`${card} flex items-center gap-3 p-4 hover:border-brand-line`}
    >
      <BrandLogo name="github" size={24} />
      <span className="min-w-0 flex-1">
        <span className="block font-medium">Pull request #{session.prNumber}</span>
        {session.branch && (
          <span className="block truncate font-mono text-xs text-muted">{session.branch}</span>
        )}
      </span>
      <ArrowUpRight aria-hidden className="size-4 shrink-0 text-muted" />
    </a>
  );
}

function latestDiff(turns: Run[]): string | null {
  for (let i = turns.length - 1; i >= 0; i--) {
    if (turns[i]!.diff !== null) return turns[i]!.diff;
  }
  return null;
}

export async function ChatView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const res = await getSession(id);
  if (!res.ok) {
    if (res.status === 404 || res.status === 400) notFound();
    return (
      <p role="alert" className="p-6 text-bad">
        {res.body.message ?? `Couldn't load this chat (${res.status}).`}
      </p>
    );
  }
  const session = res.data.session;
  const traces = await Promise.all(session.turns.map(runEventsFor));
  const last = session.turns.at(-1);
  const lastTrace = traces.at(-1);
  const active = last && ACTIVE.includes(last.status) ? last : null;
  const work = session.turns.filter((t) => t.mode !== 'plan').at(-1) ?? null;
  const files = parseDiff(latestDiff(session.turns) ?? '');

  const history = session.turns.flatMap((run, i): StepKind[] => {
    const trace = traces[i];
    if (run === active || !trace?.ok) return [];
    return [
      ...stepKinds(trace.data.events),
      ...(run.verify ? [run.verify.exitCode === 0 ? ('passed' as const) : ('bad' as const)] : []),
    ];
  });

  return (
    <LiveRunProvider
      run={
        active && {
          id: active.id,
          status: active.status,
          startedAt: active.startedAt,
          attempt: lastTrace?.ok ? lastTrace.data.attempt : active.attempt,
          events: lastTrace?.ok ? lastTrace.data.events : [],
        }
      }
    >
      <ChatShell
        title={session.title}
        repo={session.repoUrl ? repoName(session.repoUrl) : null}
        branch={session.baseRef}
        history={history}
        review={
          session.repoUrl
            ? {
                stats: {
                  files: files.length,
                  additions: files.reduce((n, f) => n + f.additions, 0),
                  deletions: files.reduce((n, f) => n + f.deletions, 0),
                },
                work,
                changes: (
                  <Changes
                    key="changes"
                    files={files}
                    commits={session.commits}
                    repoUrl={session.repoUrl}
                  />
                ),
                ship: (
                  <ShipBar
                    key="ship"
                    session={session}
                    ship={shipState(session, active !== null)}
                    runId={work?.id ?? null}
                  />
                ),
              }
            : null
        }
      >
        <AutoRefresh active={publishing(session)} />
        <PendingTurnProvider>
          <div className="mx-auto flex w-full max-w-[688px] flex-1 flex-col px-4 leading-[22px] sm:px-6">
            <ol className="grid flex-1 grid-cols-1 content-start gap-6 py-6">
              {session.turns.map((run, i) => {
                const trace = traces[i];
                return (
                  <Turn
                    key={run.id}
                    run={run}
                    events={trace?.ok ? trace.data.events : []}
                    work={run === work}
                    fixable={run === last}
                  />
                );
              })}
              {session.prUrl && (
                <li>
                  <PullRequest session={session} />
                </li>
              )}
              <PendingTurn />
            </ol>
            <Composer
              sessionId={session.id}
              activeRunId={active?.id ?? null}
              repo={session.repoUrl !== null}
              defaultMode={last?.mode ?? 'confirm'}
              config={session.config}
            />
          </div>
        </PendingTurnProvider>
      </ChatShell>
    </LiveRunProvider>
  );
}
