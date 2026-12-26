import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cancelRunAction } from '@/app/actions';
import { getRun, listModels, runEventsFor } from '@/lib/api';
import { parseDiff } from '@/lib/diff';
import { duration, repoName, time, tokens } from '@/lib/format';
import { describeModel } from '@/lib/models';
import { toolCount } from '@/lib/tools';
import { ACTIVE } from '@/lib/types';
import { button } from '@/lib/ui';
import { AutoRefresh } from './auto-refresh';
import { Files, Stats } from './changes';
import { Checks } from './checks';
import { Outcome } from './outcome';
import { Prose } from './prose';
import { RunTimeline } from './run-timeline';
import { Section } from './section';
import { StatusBadge } from './status-badge';
import { Timings } from './timings';
import { Verify } from './verify';

export async function RunDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [res, models] = await Promise.all([getRun(id), listModels()]);
  if (!res.ok) {
    if (res.status === 404 || res.status === 400) notFound();
    return (
      <p role="alert" className="text-bad">
        {res.body.message ?? `Couldn't load this run (${res.status}).`}
      </p>
    );
  }
  const { run } = res.data;
  const trace = await runEventsFor(run);
  const count = trace.ok ? toolCount(trace.data.events) : 0;
  const active = ACTIVE.includes(run.status);
  const files = parseDiff(run.diff ?? '');
  const facts = [
    run.repoUrl ? repoName(run.repoUrl) : 'No repo',
    run.testCommand,
    describeModel(run.config, models.ok ? models.data.models : {}),
  ].filter(Boolean);

  return (
    <>
      <AutoRefresh active={active} />
      <Link
        href={run.sessionId ? `/sessions/${run.sessionId}` : '/chat'}
        className="-ml-1 flex h-7 w-fit items-center gap-1 rounded-md pr-2 text-[13px] text-muted hover:text-fg"
      >
        <ChevronLeft aria-hidden className="size-4" />
        Back to the chat
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <h1 className="max-w-full min-w-0 flex-1 basis-80 text-2xl leading-8 font-medium tracking-[-0.02em] [overflow-wrap:anywhere] whitespace-pre-wrap">
          {run.task}
        </h1>
        {active && (
          <form action={cancelRunAction.bind(null, run.id)}>
            <button className={button('secondary')}>Stop</button>
          </form>
        )}
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] leading-5 text-muted">
        <StatusBadge status={run.status} />
        {facts.map((fact) => (
          <span key={fact} className="font-mono text-xs [overflow-wrap:anywhere]">
            {fact}
          </span>
        ))}
      </p>
      <div className="mt-6">
        <Stats
          items={[
            ...(trace.ok
              ? [[String(count), count === 1 ? 'step' : 'steps'] as [string, string]]
              : []),
            [tokens(run.inputTokens), 'input tokens'],
            [tokens(run.outputTokens), 'output tokens'],
            [duration(run.startedAt, run.finishedAt), active ? 'so far' : 'total'],
          ]}
        />
      </div>

      {!active && (
        <div className="mt-6 grid grid-cols-1 gap-4 text-sm leading-[22px] empty:hidden">
          <Verify run={run} />
          <Outcome run={run} />
          <Checks run={run} fixable={false} />
        </div>
      )}

      {run.timings && run.timings.length > 0 && (
        <Section title="Where the time went">
          <Timings timings={run.timings} />
        </Section>
      )}
      <Section title="Activity">
        <RunTimeline events={trace.ok ? trace.data.events : []} active={active} />
      </Section>
      {run.summary && (
        <Section title="Reply">
          <Prose>{run.summary}</Prose>
        </Section>
      )}
      {files.length > 0 && (
        <Section title="Diff">
          <Files files={files} />
        </Section>
      )}

      <p className="mt-8 text-xs text-muted tabular-nums">
        Created {time(run.createdAt)}
        {run.workerId && `, worker ${run.workerId}, attempt ${run.attempt}`}
        {run.cacheReadTokens > 0 && `, ${tokens(run.cacheReadTokens)} cached tokens`}, run{' '}
        {run.id.slice(0, 8)}
      </p>
    </>
  );
}
