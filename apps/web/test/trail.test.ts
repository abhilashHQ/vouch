import { describe, expect, it } from 'vitest';
import { stepKinds, toolCount, touchedFiles } from '../lib/trail';
import { tool } from './helpers';

const DENIED = { isError: true, output: 'The user did not approve this run_command call.' };

describe('trail', () => {
  it('sorts steps by what they did', () => {
    const events = [
      tool(1, 'grep'),
      tool(2, 'create_file'),
      tool(3, 'run_command'),
      tool(4, 'run_tests', { isError: true }),
      tool(5, 'run_command', DENIED),
      tool(6, 'finish'),
    ];
    expect(stepKinds(events)).toEqual(['read', 'edit', 'run', 'bad', 'denied']);
    expect(toolCount(events)).toBe(5);
  });

  it('lists each edited file once, without edits that failed', () => {
    const edit = (seq: number, path: string, isError = false) =>
      tool(seq, 'str_replace_edit', { args: { path }, isError });
    expect(touchedFiles([edit(1, 'a.ts'), edit(2, 'a.ts'), edit(3, 'b.ts', true)])).toEqual([
      'a.ts',
    ]);
  });
});
