import { Writable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { readFile, rename, writeFile } from 'node:fs/promises';
import type { AgentEvent, AgentMode, AgentStatus } from '@tarebox/agent';
import type { ModelOption } from '@tarebox/db';
import { emptyUsage, type Usage } from '@tarebox/llm';
import type { Sandbox } from '@tarebox/sandbox';

export const CODEX_TIMEOUT_MS = 30 * 60_000;
const OUTPUT_CHARS = 2000;
const CODEX_HOME = '/home/node/.codex';

export class CodexError extends Error {
  override name = 'CodexError';
}

/** Where the host's Codex login lives. Codex rotates refresh tokens, so a refreshed copy is written back. */
export type CodexAuth = {
  read(): Promise<string>;
  write(next: string): Promise<void>;
};

export function fileAuth(path: string): CodexAuth {
  return {
    read: () => readFile(path, 'utf8'),
    async write(next) {
      const tmp = `${path}.${randomUUID()}.tmp`;
      await writeFile(tmp, next, { mode: 0o600 });
      await rename(tmp, path);
    },
  };
}

export type PriorTurn = { task: string; summary: string | null };

export type CodexOptions = {
  box: Sandbox;
  root: string;
  task: string;
  history: PriorTurn[];
  mode: AgentMode;
  /** False when the chat has no repository: root is an empty directory. */
  repo?: boolean;
  testCommand: string | null;
  model?: string;
  effort?: string;
  fast?: boolean;
  auth: CodexAuth;
  timeoutMs?: number;
  onEvent?: (event: AgentEvent) => void;
};

export type CodexResult = { status: AgentStatus; summary: string | undefined; usage: Usage };

export function codexPrompt(
  o: Pick<CodexOptions, 'task' | 'history' | 'mode' | 'testCommand' | 'repo'>,
) {
  const parts =
    o.repo === false
      ? [
          "This chat has no repository attached. Talk it through with the user: answer, explain, sketch code in Markdown. Don't create files or run commands.",
        ]
      : [
          'You are working in a git repository inside an isolated sandbox. Change the files directly.',
          "Don't commit, push or create branches; the diff you leave behind is collected after you finish.",
          'When you are done, reply with a short summary of what you changed and why.',
        ];
  if (o.mode === 'plan' && o.repo !== false) {
    parts.push(
      'This message is a read-only question. Do not modify any files; answer from the code.',
    );
  }
  if (o.testCommand) parts.push(`The tests run with: ${o.testCommand}`);
  if (o.history.length > 0) {
    parts.push(
      'Earlier in this chat:',
      ...o.history.map((t) => `- user: ${t.task}\n  you: ${t.summary ?? '(no reply)'}`),
    );
  }
  parts.push('', 'Request:', o.task);
  return parts.join('\n');
}

type Item = {
  id?: string;
  type?: string;
  text?: string;
  command?: string;
  aggregated_output?: string;
  exit_code?: number | null;
  status?: string;
  changes?: { path?: string; kind?: string }[];
};

type CodexLine = {
  type?: string;
  item?: Item;
  usage?: { input_tokens?: number; cached_input_tokens?: number; output_tokens?: number };
  error?: { message?: string };
  message?: string;
};

/**
 * Codex runs every command as `/bin/bash -lc <cmd>`; the trace keeps only `<cmd>`. The command is
 * one shell word, which can mix single quotes, double quotes and escapes.
 */
export function shellCommand(command: string): string {
  const wrapper = /^\S*\/(?:ba)?sh -l?c /.exec(command)?.[0];
  if (!wrapper) return command;
  const word = command.slice(wrapper.length);
  const part = /'([^']*)'|"((?:[^"\\]|\\.)*)"|\\(.)|([^\s'"\\;&|<>()$`]+)/sy;
  let out = '';
  while (part.lastIndex < word.length) {
    const m = part.exec(word);
    if (!m) return command;
    const [, single, double, escaped, bare] = m;
    out += single ?? double?.replace(/\\([\\"$`])/g, '$1') ?? escaped ?? bare ?? '';
  }
  return out || command;
}

/** Turns `codex exec --json` lines into Tarebox's agent events. */
export function codexEvents(onEvent: (event: AgentEvent) => void, root = '') {
  const relative = (path: string | undefined) =>
    root && path?.startsWith(`${root}/`) ? path.slice(root.length + 1) : path;
  const started = new Map<string, number>();
  const usage = emptyUsage();
  let step = 0;
  let summary: string | undefined;
  let completed = false;
  let failure: string | undefined;

  const tool = (name: string, args: unknown, isError: boolean, output: string, id: string) => {
    const begin = started.get(id);
    onEvent({
      type: 'tool',
      step,
      id,
      name,
      args,
      isError,
      durationMs: begin === undefined ? 0 : Math.round(performance.now() - begin),
      output: output.slice(-OUTPUT_CHARS),
    });
  };

  const line = (raw: string) => {
    let msg: CodexLine;
    try {
      msg = JSON.parse(raw) as CodexLine;
    } catch {
      return;
    }
    const item = msg.item;
    const id = item?.id ?? `codex-${step}`;
    switch (msg.type) {
      case 'item.started':
        started.set(id, performance.now());
        return;
      case 'item.completed':
        if (!item) return;
        if (item.type === 'command_execution') {
          step++;
          const failed = item.status === 'failed' || (item.exit_code ?? 0) !== 0;
          tool(
            'run_command',
            { command: item.command && shellCommand(item.command) },
            failed,
            item.aggregated_output ?? '',
            id,
          );
        } else if (item.type === 'file_change') {
          step++;
          for (const [i, change] of (item.changes ?? []).entries()) {
            const args = { path: relative(change.path), kind: change.kind };
            tool('changed_file', args, item.status === 'failed', '', `${id}-${i}`);
          }
        } else if (item.type === 'agent_message' && item.text) {
          step++;
          summary = item.text;
          onEvent({
            type: 'llm',
            step,
            stopReason: 'end',
            usage: emptyUsage(),
            latencyMs: 0,
            text: item.text,
          });
        }
        return;
      case 'turn.completed': {
        completed = true;
        const cached = msg.usage?.cached_input_tokens ?? 0;
        const turn = {
          ...emptyUsage(),
          inputTokens: Math.max(0, (msg.usage?.input_tokens ?? 0) - cached),
          cacheReadTokens: cached,
          outputTokens: msg.usage?.output_tokens ?? 0,
        };
        usage.inputTokens += turn.inputTokens;
        usage.cacheReadTokens += turn.cacheReadTokens;
        usage.outputTokens += turn.outputTokens;
        onEvent({ type: 'llm', step, stopReason: 'end', usage: turn, latencyMs: 0, text: '' });
        return;
      }
      case 'turn.failed':
        failure = msg.error?.message ?? 'the Codex turn failed';
        return;
      case 'error':
        failure = msg.message ?? 'Codex reported an error';
        return;
    }
  };

  return {
    line,
    changed: (path: string, kind: ChangeKind) =>
      tool('changed_file', { path, kind }, false, '', `edit-${path}`),
    result: () => ({ usage, summary, completed, failure }),
  };
}

type ChangeKind = 'add' | 'update' | 'delete';

const MAX_EDITS = 200;

// One "<status> <hash> <path>" record per file that differs from the last commit. Optional locks are
// off so this never gets in the way of a git command Codex is running.
const CHANGED_FILES = `
export GIT_OPTIONAL_LOCKS=0
{
  git diff --name-status --no-renames --no-ext-diff -z HEAD
  git ls-files --others --exclude-standard --exclude=node_modules -z |
    while IFS= read -r -d '' f; do printf 'A\\0%s\\0' "$f"; done
} | head -z -n ${MAX_EDITS * 2} | while IFS= read -r -d '' s && IFS= read -r -d '' f; do
  hash=$(git hash-object -- "$f" 2>/dev/null) || hash=-
  printf '%s %s %s\\0' "$s" "$hash" "$f"
done`;

const KINDS: Record<string, ChangeKind> = { A: 'add', D: 'delete' };

/** Codex often edits files from the shell and reports only the command, so look at the repo too. */
export async function watchEdits(
  box: Sandbox,
  root: string,
  onEdit: (path: string, kind: ChangeKind) => void,
) {
  const read = async () => {
    // No short timeout: a command that times out makes the sandbox kill everything running in it.
    const res = await box.exec(['bash', '-c', CHANGED_FILES], {
      cwd: root,
      timeoutMs: CODEX_TIMEOUT_MS,
    });
    if (res.exitCode !== 0 || res.truncated) return null;
    return new Map(
      res.stdout.split('\0').flatMap((record): [string, { kind: ChangeKind; hash: string }][] => {
        const m = /^(\S+) (\S+) (.+)$/s.exec(record);
        return m ? [[m[3]!, { kind: KINDS[m[1]!] ?? 'update', hash: m[2]! }]] : [];
      }),
    );
  };

  const before = await read().catch(() => null);
  const reported = new Set<string>();
  let running: Promise<void> | null = null;
  let again = false;

  const look = async () => {
    do {
      again = false;
      const now = await read().catch(() => null);
      if (!now) return;
      for (const [path, { kind, hash }] of now) {
        if (before!.get(path)?.hash === hash || reported.has(path)) continue;
        if (reported.size >= MAX_EDITS) return;
        reported.add(path);
        onEdit(path, kind);
      }
    } while (again);
  };

  const check = () => {
    if (!before) return;
    if (running) again = true;
    else running = look().finally(() => (running = null));
  };

  return {
    check,
    /** Codex reported this one itself. */
    seen: (path: string) => void reported.add(path),
    /** Looks once more and waits for it. */
    finish: async () => {
      check();
      await running;
    },
  };
}

function lineSplitter(onLine: (line: string) => void): Writable {
  let buffer = '';
  return new Writable({
    write(chunk: Buffer, _enc, done) {
      buffer += chunk.toString('utf8');
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const raw = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (raw) onLine(raw);
      }
      done();
    },
    final(done) {
      if (buffer.trim()) onLine(buffer.trim());
      done();
    },
  });
}

/**
 * Runs `use` with the host's Codex login in the box and its network on. Both are taken away again
 * before this returns, whatever happened, and a login Codex refreshed is written back.
 */
async function withLogin<T>(box: Sandbox, login: CodexAuth, use: () => Promise<T>): Promise<T> {
  const auth = await login.read();
  const wrote = await box.exec(
    ['sh', '-c', `umask 077 && mkdir -p ${CODEX_HOME} && cat > ${CODEX_HOME}/auth.json`],
    { stdin: auth },
  );
  if (wrote.exitCode !== 0) throw new CodexError(`writing the Codex login failed: ${wrote.stderr}`);

  let outcome: { value: T } | { error: unknown };
  try {
    await box.connectNetwork();
    outcome = { value: await use() };
  } catch (error) {
    outcome = { error };
  }
  await box.killStrays().catch(() => {});
  await box.disconnectNetwork();
  const after = await box.exec(['cat', `${CODEX_HOME}/auth.json`]).catch(() => null);
  if (after?.exitCode === 0 && after.stdout !== auth && isLogin(after.stdout)) {
    await login.write(after.stdout);
  }
  const wiped = await box.exec(['rm', '-rf', CODEX_HOME]);
  if (wiped.exitCode !== 0)
    throw new CodexError(`removing the Codex login failed: ${wiped.stderr}`);
  if ('error' in outcome) throw outcome.error;
  return outcome.value;
}

type CatalogEntry = {
  slug?: string;
  display_name?: string;
  visibility?: string;
  default_reasoning_level?: string;
  supported_reasoning_levels?: { effort?: string }[];
  service_tiers?: { id?: string }[];
};

/** Keeps a turn going past its reply for long jobs, which CODEX_TIMEOUT_MS would cut off. */
const UNBOUNDED_EFFORT = 'persistent';
const FAST_TIER = 'priority';

export function codexModels(catalog: string): ModelOption[] {
  const { models = [] } = JSON.parse(catalog) as { models?: CatalogEntry[] };
  return models.flatMap((m): ModelOption[] => {
    if (!m.slug || m.visibility !== 'list') return [];
    const efforts = (m.supported_reasoning_levels ?? []).flatMap(({ effort }) =>
      effort && effort !== UNBOUNDED_EFFORT ? [effort] : [],
    );
    const standard = m.default_reasoning_level;
    return [
      {
        id: m.slug,
        label: m.display_name ?? m.slug,
        ...(efforts.length > 0 ? { efforts } : {}),
        ...(standard && efforts.includes(standard) ? { defaultEffort: standard } : {}),
        ...(m.service_tiers?.some((t) => t.id === FAST_TIER) ? { fast: true } : {}),
      },
    ];
  });
}

/** The models this login can run, asked of the Codex version in the sandbox that will run them. */
export async function listCodexModels(box: Sandbox, auth: CodexAuth): Promise<ModelOption[]> {
  const res = await withLogin(box, auth, () =>
    box.exec(['codex', 'debug', 'models'], {
      env: { CODEX_HOME },
      maxOutputBytes: 8 * 1024 * 1024,
      timeoutMs: 60_000,
    }),
  );
  if (res.exitCode !== 0 || res.truncated)
    throw new CodexError(`listing models failed: ${res.stderr.trim().slice(-500)}`);
  return codexModels(res.stdout);
}

export const codexArgs = (o: Pick<CodexOptions, 'root' | 'model' | 'effort' | 'fast'>) => [
  'codex',
  'exec',
  '--json',
  '--ephemeral',
  '--skip-git-repo-check',
  '--dangerously-bypass-approvals-and-sandbox',
  '-C',
  o.root,
  ...(o.model ? ['-m', o.model] : []),
  ...(o.effort ? ['-c', `model_reasoning_effort="${o.effort}"`] : []),
  ...(o.fast ? ['-c', `service_tier="${FAST_TIER}"`] : []),
  '-',
];

/** Runs Codex CLI headless inside the agent's sandbox. */
export async function runCodex(opts: CodexOptions): Promise<CodexResult> {
  const { box } = opts;
  const events = codexEvents((e) => {
    opts.onEvent?.(e);
    if (e.type !== 'tool' || e.name !== 'changed_file') edits?.check();
    else edits?.seen((e.args as { path: string }).path);
  }, opts.root);
  const edits =
    opts.mode === 'plan' || opts.repo === false
      ? null
      : await watchEdits(box, opts.root, events.changed);

  const res = await withLogin(box, opts.auth, async () => {
    const ran = await box.exec(codexArgs(opts), {
      cwd: opts.root,
      env: { CODEX_HOME },
      stdin: codexPrompt(opts),
      stdout: lineSplitter(events.line),
      timeoutMs: opts.timeoutMs ?? CODEX_TIMEOUT_MS,
    });
    await edits?.finish();
    return ran;
  });

  const { usage, summary, completed, failure } = events.result();
  if (res.timedOut)
    throw new CodexError(`Codex ran past ${(opts.timeoutMs ?? CODEX_TIMEOUT_MS) / 60_000} minutes`);
  if (failure) throw new CodexError(failure);
  if (!completed) {
    throw new CodexError(
      `Codex exited with code ${res.exitCode} before finishing: ${res.stderr.trim().slice(-2000)}`,
    );
  }
  return { status: summary ? 'finished' : 'no_tool_call', summary, usage };
}

function isLogin(text: string): boolean {
  try {
    const parsed = JSON.parse(text) as { tokens?: unknown; OPENAI_API_KEY?: unknown };
    return Boolean(parsed.tokens || parsed.OPENAI_API_KEY);
  } catch {
    return false;
  }
}
