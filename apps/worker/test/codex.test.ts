import type { AgentEvent } from '@tarebox/agent';
import { describe, expect, it } from 'vitest';
import { codexEvents, codexPrompt, shellCommand, watchEdits } from '../src/codex.ts';
import type { Sandbox } from '@tarebox/sandbox';

const feed = (lines: object[]) => {
  const events: AgentEvent[] = [];
  const parser = codexEvents((e) => events.push(e));
  for (const l of lines) parser.line(JSON.stringify(l));
  return { events, result: parser.result() };
};

describe('codexEvents', () => {
  it('maps commands, file changes and the final message onto agent events', () => {
    const { events, result } = feed([
      { type: 'thread.started', thread_id: 't' },
      { type: 'item.started', item: { id: 'c1', type: 'command_execution', command: 'npm test' } },
      {
        type: 'item.completed',
        item: {
          id: 'c1',
          type: 'command_execution',
          command: 'npm test',
          aggregated_output: '1 failing',
          exit_code: 1,
          status: 'failed',
        },
      },
      {
        type: 'item.completed',
        item: {
          id: 'f1',
          type: 'file_change',
          status: 'completed',
          changes: [
            { path: 'src/a.js', kind: 'update' },
            { path: 'test/a.test.js', kind: 'add' },
          ],
        },
      },
      { type: 'item.completed', item: { id: 'm1', type: 'agent_message', text: 'fixed it' } },
      {
        type: 'turn.completed',
        usage: { input_tokens: 1000, cached_input_tokens: 400, output_tokens: 50 },
      },
    ]);

    expect(events.map((e) => (e.type === 'tool' ? e.name : 'llm'))).toEqual([
      'run_command',
      'changed_file',
      'changed_file',
      'llm',
      'llm',
    ]);
    expect(events[0]).toMatchObject({
      args: { command: 'npm test' },
      isError: true,
      output: '1 failing',
    });
    expect(events[2]).toMatchObject({ args: { path: 'test/a.test.js', kind: 'add' } });
    expect(result).toMatchObject({
      completed: true,
      summary: 'fixed it',
      usage: { inputTokens: 600, cacheReadTokens: 400, outputTokens: 50 },
    });
  });

  it('records a failed turn and ignores lines that are not JSON', () => {
    const events: AgentEvent[] = [];
    const parser = codexEvents((e) => events.push(e));
    parser.line('warning: something on stdout');
    parser.line(JSON.stringify({ type: 'turn.failed', error: { message: 'unauthorized' } }));
    expect(events).toEqual([]);
    expect(parser.result()).toMatchObject({ completed: false, failure: 'unauthorized' });
  });
});

describe('shellCommand', () => {
  it('unwraps the bash -lc wrapper, including escaped quotes', () => {
    expect(shellCommand("/bin/bash -lc 'npm test'")).toBe('npm test');
    expect(shellCommand(String.raw`/bin/bash -lc 'rg -n '\''a b'\'' src'`)).toBe("rg -n 'a b' src");
    expect(shellCommand("/bin/bash -lc 'line one\nline two'")).toBe('line one\nline two');
  });

  it('unwraps a command that mixes quote styles', () => {
    expect(shellCommand(String.raw`/bin/bash -lc "git grep -in 'failure' src | head -5"`)).toBe(
      "git grep -in 'failure' src | head -5",
    );
    expect(
      shellCommand(
        String.raw`/bin/bash -lc "sed -n '1,78p' "'$(find src -name a.ts); echo "done"'`,
      ),
    ).toBe(`sed -n '1,78p' $(find src -name a.ts); echo "done"`);
    expect(shellCommand(String.raw`/bin/bash -lc "echo \"\$HOME\" \\n"`)).toBe(
      String.raw`echo "$HOME" \n`,
    );
    expect(shellCommand('/bin/bash -lc ls')).toBe('ls');
  });

  it('leaves a line with more than the wrapped command alone', () => {
    const line = "/bin/bash -lc 'x' && rm y";
    expect(shellCommand(line)).toBe(line);
  });

  it('leaves anything else alone', () => {
    expect(shellCommand('npm test')).toBe('npm test');
    expect(shellCommand("bash -c 'x' && y")).toBe("bash -c 'x' && y");
  });
});

describe('watchEdits', () => {
  const boxWith = (...reads: string[][]) => {
    let n = 0;
    return {
      exec: () =>
        Promise.resolve({
          exitCode: 0,
          truncated: false,
          stdout: (reads[Math.min(n++, reads.length - 1)] ?? []).map((r) => `${r}\0`).join(''),
        }),
    } as unknown as Sandbox;
  };
  const watch = async (...reads: string[][]) => {
    const seen: string[] = [];
    const edits = await watchEdits(boxWith(...reads), '/r', (path, kind) =>
      seen.push(`${kind} ${path}`),
    );
    return { seen, edits };
  };

  it('reports files that changed since the turn began, each once', async () => {
    const { seen, edits } = await watch(
      ['M aaa old.ts', 'M bbb kept.ts'],
      ['M ccc old.ts', 'M bbb kept.ts', 'A ddd new file.ts', 'D - gone.ts'],
    );
    edits.check();
    await edits.finish();
    expect(seen).toEqual(['update old.ts', 'add new file.ts', 'delete gone.ts']);
  });

  it('skips a file Codex already reported', async () => {
    const { seen, edits } = await watch([], ['M aaa a.ts', 'M bbb b.ts']);
    edits.seen('a.ts');
    await edits.finish();
    expect(seen).toEqual(['update b.ts']);
  });

  it('stays quiet when the repo cannot be read', async () => {
    const box = { exec: () => Promise.reject(new Error('gone')) } as unknown as Sandbox;
    const edits = await watchEdits(box, '/r', () => expect.unreachable());
    await edits.finish();
  });
});

describe('codexEvents paths', () => {
  it('makes file changes relative to the repo root', () => {
    const events: AgentEvent[] = [];
    const feed = codexEvents((e) => events.push(e), '/workspace/repo');
    feed.line(
      JSON.stringify({
        type: 'item.completed',
        item: {
          id: 'f1',
          type: 'file_change',
          status: 'completed',
          changes: [{ path: '/workspace/repo/src/range.js', kind: 'update' }],
        },
      }),
    );
    expect(events[0]).toMatchObject({ args: { path: 'src/range.js' } });
  });
});

describe('codexPrompt', () => {
  it('carries the mode, test command and earlier turns', () => {
    const prompt = codexPrompt({
      task: 'add a helper',
      mode: 'plan',
      testCommand: 'npm test',
      history: [{ task: 'what is this', summary: 'a utils lib' }],
    });
    expect(prompt).toContain('read-only question');
    expect(prompt).toContain('The tests run with: npm test');
    expect(prompt).toContain('- user: what is this\n  you: a utils lib');
    expect(prompt.endsWith('Request:\nadd a helper')).toBe(true);
  });
});
