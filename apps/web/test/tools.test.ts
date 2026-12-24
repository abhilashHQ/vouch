import { describe, expect, it } from 'vitest';
import { toolCount, touchedFiles, wasDenied } from '../lib/tools';
import { tool } from './helpers';

const DENIED = { isError: true, output: 'The user did not approve this run_command call.' };

describe('tools', () => {
  it('counts every step but the finish call', () => {
    const events = [
      tool(1, 'grep'),
      tool(2, 'run_tests', { isError: true }),
      tool(3, 'run_command', DENIED),
      tool(4, 'finish'),
    ];
    expect(toolCount(events)).toBe(3);
  });

  it('tells a denied call from a failed one', () => {
    expect(wasDenied({ isError: true, output: DENIED.output })).toBe(true);
    expect(wasDenied({ isError: true, output: 'exit 1' })).toBe(false);
  });

  it('lists each edited file once, without edits that failed', () => {
    const edit = (seq: number, path: string, isError = false) =>
      tool(seq, 'str_replace_edit', { args: { path }, isError });
    expect(touchedFiles([edit(1, 'a.ts'), edit(2, 'a.ts'), edit(3, 'b.ts', true)])).toEqual([
      'a.ts',
    ]);
  });
});
