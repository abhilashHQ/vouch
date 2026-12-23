'use client';

import {
  ChevronRight,
  FileCode,
  FilePlusCorner,
  FlaskConical,
  FolderSearch,
  Hand,
  Pencil,
  Search,
  Terminal,
  type LucideIcon,
} from 'lucide-react';
import { elapsed } from '@/lib/format';
import { describeStep } from '@/lib/steps';
import { toolCount, wasDenied } from '@/lib/trail';
import type { RunEvent, ToolEventData } from '@/lib/types';
import { MarkdownText } from './markdown';

const ICONS: Record<string, LucideIcon> = {
  grep: Search,
  glob: FolderSearch,
  view_file: FileCode,
  str_replace_edit: Pencil,
  create_file: FilePlusCorner,
  changed_file: Pencil,
  run_command: Terminal,
  run_tests: FlaskConical,
};

export function EditPreview({ args }: { args: Record<string, unknown> }) {
  const rows = (sign: string, value: unknown, cls: string, mark: string) =>
    String(value ?? '')
      .split('\n')
      .map((l, i) => (
        <div key={`${sign}${i}`} className={`w-max min-w-full px-3 whitespace-pre ${cls}`}>
          <span className={`mr-2 select-none ${mark}`}>{sign}</span>
          {l}
        </div>
      ));
  return (
    <div
      tabIndex={0}
      className="max-h-72 overflow-auto rounded-lg border border-line bg-code py-2 font-mono text-xs leading-5 text-fg"
    >
      {rows('−', args.old_str, 'bg-del', 'text-bad')}
      {rows('+', args.new_str, 'bg-add', 'text-ok')}
    </div>
  );
}

function Extra({ children }: { children: string }) {
  return (
    <span className="font-mono text-xs tabular-nums">
      {children.split(' ').map((part, i) => (
        <span
          key={i}
          className={part.startsWith('+') ? 'text-ok' : part.startsWith('−') ? 'text-bad' : ''}
        >
          {i > 0 && ' '}
          {part}
        </span>
      ))}
    </span>
  );
}

export function Step({ data }: { data: ToolEventData }) {
  const denied = wasDenied(data);
  const label = describeStep({ ...data, isError: data.isError && !denied });
  const verb = denied ? 'Denied' : label.verb;
  const Icon = denied ? Hand : (ICONS[data.name] ?? Terminal);
  const failed = data.isError && !denied;
  return (
    <details className="group/step text-[13px] leading-5 text-muted">
      <summary className="flex h-8 cursor-pointer list-none items-center gap-2 rounded-md hover:text-fg">
        <Icon
          aria-hidden
          className={`size-4 shrink-0 ${failed ? 'text-bad' : denied ? 'text-faint' : 'text-brand-line'}`}
        />
        <span className="min-w-0 flex-1 truncate">
          <span className={failed ? 'text-bad' : ''}>{verb}</span>{' '}
          {label.target && <span className="font-mono text-xs text-fg">{label.target}</span>}
          {failed && data.name === 'run_command' && <span className="text-bad"> failed</span>}
        </span>
        {label.extra && !denied && <Extra>{label.extra}</Extra>}
      </summary>
      <div className="grid grid-cols-1 gap-2 pt-1 pb-2 pl-6">
        {data.name === 'str_replace_edit' && data.args && <EditPreview args={data.args} />}
        {data.output && !denied && (
          <pre
            tabIndex={0}
            className={`max-h-72 overflow-auto rounded-lg border border-line bg-code p-3 font-mono text-xs leading-5 whitespace-pre-wrap ${failed ? 'text-bad' : ''}`}
          >
            {data.output}
          </pre>
        )}
      </div>
    </details>
  );
}

const steps = (n: number) => `${n} step${n === 1 ? '' : 's'}`;

export function WorkLog({
  events,
  active,
  startedAt,
  finishedAt,
  reply,
}: {
  events: RunEvent[];
  active: boolean;
  startedAt: string | null;
  finishedAt: string | null;
  reply: string | null;
}) {
  const items = events.filter(
    (e) =>
      (e.type === 'tool' && e.data.name !== 'finish') ||
      (e.type === 'llm' && e.data.text?.trim() && e.data.text.trim() !== reply?.trim()),
  );
  if (items.length === 0) return null;
  const count = steps(toolCount(events));

  return (
    <details open={active} className="group/log text-[13px] leading-5 text-muted">
      <summary className="flex h-7 w-fit cursor-pointer list-none items-center gap-2 rounded-md hover:text-fg">
        <ChevronRight
          aria-hidden
          className="size-4 shrink-0 transition-transform group-open/log:rotate-90"
        />
        {active
          ? `Working, ${count} so far`
          : `Worked for ${elapsed(startedAt, finishedAt)}, ${count}`}
      </summary>
      <div className="ml-[7px] grid min-w-0 grid-cols-1 border-l border-line-strong pl-4">
        {items.map((e) =>
          e.type === 'tool' ? (
            <Step key={e.seq} data={e.data} />
          ) : (
            <div key={e.seq} className="py-1.5">
              <MarkdownText size="sm">{e.data.text!.trim()}</MarkdownText>
            </div>
          ),
        )}
      </div>
    </details>
  );
}
