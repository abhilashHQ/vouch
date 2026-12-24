import type { Commit, Run, RunEvent, Session, ToolEventData } from '../lib/types';

export const tool = (
  seq: number,
  name: string,
  data: Partial<ToolEventData> = {},
): Extract<RunEvent, { type: 'tool' }> => ({
  seq,
  step: seq,
  type: 'tool',
  data: { name, isError: false, durationMs: 1, output: '', ...data },
  createdAt: '2026-01-01T00:00:00Z',
});

export const run = (over: Partial<Run> = {}): Run => ({
  id: 'run',
  sessionId: 'chat',
  turn: 1,
  status: 'succeeded',
  attempt: 1,
  workerId: null,
  repoUrl: 'https://github.com/acme/shop',
  baseRef: 'main',
  task: 'do it',
  mode: 'edits',
  testCommand: 'pnpm test',
  config: {},
  createdAt: '2026-01-01T00:00:00Z',
  startedAt: '2026-01-01T00:00:00Z',
  finishedAt: '2026-01-01T00:01:00Z',
  steps: 1,
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  summary: null,
  diff: 'diff one',
  failureKind: null,
  failureDetail: null,
  timings: null,
  checks: [],
  verify: { command: 'pnpm test', exitCode: 0, ms: 1, clean: true, passed: 162, failed: 0 },
  ...over,
});

export const commit = (turn: number): Commit => ({
  id: `c${turn}`,
  sessionId: 'chat',
  turn,
  message: 'a commit',
  sha: null,
  createdAt: '2026-01-01T00:00:00Z',
});

export const session = (
  turns: Run[],
  commits: Commit[] = [],
  over: Partial<Session> = {},
): Session & { turns: Run[]; commits: Commit[] } => ({
  id: 'chat',
  title: 'A chat',
  repoUrl: 'https://github.com/acme/shop',
  baseRef: 'main',
  testCommand: 'pnpm test',
  config: {},
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  branch: null,
  pushedTurn: null,
  publishState: null,
  publishError: null,
  prNumber: null,
  prUrl: null,
  ...over,
  turns,
  commits,
});
