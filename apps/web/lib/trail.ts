import type { RunEvent } from './types';

export type StepKind = 'read' | 'edit' | 'run' | 'bad' | 'denied' | 'passed' | 'now' | 'wait';

const EDITS = ['str_replace_edit', 'create_file', 'changed_file'];
const RUNS = ['run_command', 'run_tests'];

export function stepKinds(events: readonly RunEvent[]): StepKind[] {
  return events.flatMap((e): StepKind[] => {
    if (e.type !== 'tool' || e.data.name === 'finish') return [];
    if (wasDenied(e.data)) return ['denied'];
    if (e.data.isError) return ['bad'];
    if (EDITS.includes(e.data.name)) return ['edit'];
    return RUNS.includes(e.data.name) ? ['run'] : ['read'];
  });
}

export const toolCount = (events: readonly RunEvent[]) => stepKinds(events).length;

/** Files a turn has edited so far, before its diff exists. */
export function touchedFiles(events: readonly RunEvent[]): string[] {
  const files = new Set<string>();
  for (const e of events) {
    if (e.type !== 'tool' || e.data.isError || !EDITS.includes(e.data.name)) continue;
    if (typeof e.data.args?.path === 'string') files.add(e.data.args.path);
  }
  return [...files];
}

const DENIED = 'The user did not approve this';

/** The agent's loop answers a denied call with this sentence instead of running it. */
export const wasDenied = (e: { isError: boolean; output: string }) =>
  e.isError && e.output.startsWith(DENIED);
