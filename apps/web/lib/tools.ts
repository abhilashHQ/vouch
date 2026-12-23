import type { RunEvent } from './types';

const EDITS = ['str_replace_edit', 'create_file', 'changed_file'];

export const toolCount = (events: readonly RunEvent[]) =>
  events.filter((e) => e.type === 'tool' && e.data.name !== 'finish').length;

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
