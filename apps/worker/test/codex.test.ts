import type { AgentEvent } from '@tarebox/agent';
import { describe, expect, it } from 'vitest';
import {
  codexArgs,
  codexEvents,
  codexModels,
  codexPrompt,
  listCodexModels,
  shellCommand,
  watchEdits,
} from '../src/codex.ts';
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

describe('codexArgs', () => {
  it('leaves out what was not picked', () => {
    const args = codexArgs({ root: '/r' });
    expect(args).not.toContain('-m');
    expect(args).not.toContain('-c');
    expect(args.at(-1)).toBe('-');
  });

  it('passes the model, reasoning level and fast tier', () => {
    const args = codexArgs({ root: '/r', model: 'gpt-x', effort: 'high', fast: true }).join(' ');
    expect(args).toContain('-m gpt-x');
    expect(args).toContain('-c model_reasoning_effort="high"');
    expect(args).toContain('-c service_tier="priority"');
  });
});

describe('codexModels', () => {
  const entry = {
    slug: 'gpt-x',
    display_name: 'GPT-X',
    visibility: 'list',
    default_reasoning_level: 'medium',
    supported_reasoning_levels: [{ effort: 'low' }, { effort: 'medium' }, { effort: 'persistent' }],
    service_tiers: [{ id: 'priority', name: 'Fast' }],
  };

  it('keeps listed models, their bounded levels and whether they have a fast tier', () => {
    const plain = { slug: 'gpt-y', visibility: 'list' };
    const hidden = { ...entry, slug: 'secret', visibility: 'hide' };
    expect(codexModels(JSON.stringify({ models: [entry, plain, hidden] }))).toEqual([
      {
        id: 'gpt-x',
        label: 'GPT-X',
        efforts: ['low', 'medium'],
        defaultEffort: 'medium',
        fast: true,
      },
      { id: 'gpt-y', label: 'gpt-y' },
    ]);
  });

  it('takes the login and the network back when listing fails, and keeps a refreshed login', async () => {
    const calls: string[] = [];
    let saved = '';
    const ok = { exitCode: 0, stdout: '', stderr: '', truncated: false };
    const refreshed = JSON.stringify({ tokens: { access: 'new' } });
    const box = {
      exec: (cmd: string[]) => {
        calls.push(cmd[0]!);
        if (cmd[0] === 'codex') return Promise.resolve({ ...ok, exitCode: 1, stderr: 'offline' });
        return Promise.resolve(cmd[0] === 'cat' ? { ...ok, stdout: refreshed } : ok);
      },
      connectNetwork: () => Promise.resolve(void calls.push('connect')),
      disconnectNetwork: () => Promise.resolve(void calls.push('disconnect')),
      killStrays: () => Promise.resolve(),
    } as unknown as Sandbox;
    const auth = {
      read: () => Promise.resolve('{"tokens":{"access":"old"}}'),
      write: (next: string) => Promise.resolve(void (saved = next)),
    };
    await expect(listCodexModels(box, auth)).rejects.toThrow(/offline/);
    expect(calls).toEqual(['sh', 'connect', 'codex', 'disconnect', 'cat', 'rm']);
    expect(saved).toBe(refreshed);
  });
});
