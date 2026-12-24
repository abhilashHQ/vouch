import { millis, tokens } from '@/lib/format';
import type { LlmEventData, RunEvent } from '@/lib/types';
import { MarkdownText } from './markdown';
import { Step } from './work-log';

function ModelCall({ data }: { data: LlmEventData }) {
  const facts = [
    data.latencyMs !== undefined && millis(data.latencyMs),
    data.usage && `${tokens(data.usage.inputTokens)} in, ${tokens(data.usage.outputTokens)} out`,
    data.retries?.length &&
      `after ${data.retries.map((r) => `${r.kind}${r.status ? ` ${r.status}` : ''}`).join(', ')}`,
  ].filter(Boolean);
  return (
    <>
      <p className="py-1.5 text-xs text-muted tabular-nums">Model call, {facts.join(', ')}</p>
      {data.text?.trim() && <MarkdownText size="sm">{data.text.trim()}</MarkdownText>}
    </>
  );
}

export function RunTimeline({ events, active }: { events: RunEvent[]; active: boolean }) {
  if (events.length === 0) {
    return (
      <p className="text-muted">
        {active ? 'Waiting for the first step.' : 'No steps were recorded for this run.'}
      </p>
    );
  }

  let step = 0;

  return (
    <ol className="grid grid-cols-1 gap-3">
      {events.map((e) => (
        <li key={e.seq} className="grid grid-cols-[24px_minmax(0,1fr)] gap-x-2">
          <span className="py-1.5 text-xs text-faint tabular-nums">
            {e.type === 'tool' && e.data.name !== 'finish' && ++step}
          </span>
          <div className="min-w-0">
            {e.type === 'llm' ? <ModelCall data={e.data} /> : <Step data={e.data} />}
          </div>
        </li>
      ))}
      {active && <li className="ml-8 text-muted">Working</li>}
    </ol>
  );
}
