export type RunMode = 'plan' | 'confirm' | 'edits' | 'auto';

export type Approval = {
  id: string;
  tool: string;
  args: Record<string, unknown> | null;
  status: 'pending' | 'allowed' | 'denied' | 'expired';
};

export type Finding = {
  kind: 'secret' | 'workflow' | 'test_rewrite' | 'large_file';
  severity: 'block' | 'warn';
  file: string;
  line?: number;
  message: string;
};

export type RunStatus =
  'queued' | 'running' | 'waiting' | 'succeeded' | 'failed' | 'error' | 'cancelled';

export type Run = {
  id: string;
  sessionId: string | null;
  turn: number | null;
  status: RunStatus;
  attempt: number;
  workerId: string | null;
  repoUrl: string | null;
  baseRef: string | null;
  task: string;
  mode: RunMode;
  testCommand: string | null;
  config: Config;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  steps: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  summary: string | null;
  diff: string | null;
  failureKind: string | null;
  failureDetail: string | null;
  timings: { phase: string; ms: number }[] | null;
  checks: Finding[] | null;
  verify: VerifyResult | null;
};

export type VerifyResult = {
  command: string;
  exitCode: number;
  ms: number;
  clean: boolean;
  passed?: number;
  failed?: number;
  skipped?: number;
};

export type FormState = {
  error?: string;
  fields?: Record<string, string>;
  sent?: number;
};

export const ACTIVE: readonly RunStatus[] = ['queued', 'running', 'waiting'];

export type LivePhase = {
  phase: 'clone' | 'sandbox' | 'restore' | 'setup' | 'agent' | 'verify';
  detail: string | null;
};

export type LlmEventData = {
  stopReason?: string;
  usage?: { inputTokens: number; outputTokens: number; cacheReadTokens: number };
  latencyMs?: number;
  text?: string;
  retries?: FailedTry[];
};

/** A model call that failed and was tried again. */
export type FailedTry = { kind: string; status?: number; ms: number };

/** Live: a model call failed, try `n` of `of`, next one in `delayMs`. */
export type LiveRetry = { n: number; of: number; kind: string; status?: number; delayMs: number };

/** Live: a tool call that has started and not finished. */
export type RunningTool = { step: number; name: string; args?: Record<string, unknown> };

export type ToolEventData = {
  id?: string;
  name: string;
  args?: Record<string, unknown>;
  isError: boolean;
  durationMs: number;
  output: string;
};

export type RunEvent =
  | { seq: number; step: number; type: 'llm'; data: LlmEventData; createdAt: string }
  | { seq: number; step: number; type: 'tool'; data: ToolEventData; createdAt: string };

export type Session = {
  id: string;
  title: string;
  repoUrl: string | null;
  baseRef: string | null;
  testCommand: string | null;
  config: Config;
  createdAt: string;
  updatedAt: string;
  branch: string | null;
  pushedTurn: number | null;
  publishState: 'queued' | 'pushing' | 'pushed' | 'failed' | null;
  publishError: string | null;
  prNumber: number | null;
  prUrl: string | null;
};

export type SessionSummary = Session & {
  turns: number;
  lastStatus: RunStatus | null;
  blocked: boolean;
};

export type Commit = {
  id: string;
  sessionId: string;
  turn: number;
  message: string;
  sha: string | null;
  createdAt: string;
};

export type SessionWithTurns = Session & { turns: Run[]; commits: Commit[] };

export const PROVIDERS = [
  { id: 'codex', label: 'ChatGPT (Codex)' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'anthropic', label: 'Anthropic' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'openrouter', label: 'OpenRouter' },
] as const;

export type ProviderId = (typeof PROVIDERS)[number]['id'];

/** Everything but ChatGPT, which signs in on the worker, runs on an API key. */
export type KeyedProviderId = Exclude<ProviderId, 'codex'>;

export type ProviderKey = { provider: KeyedProviderId; last4: string; savedAt: string };

export type Settings = Omit<Config, 'engine'>;

export type Config = {
  engine?: 'tarebox' | 'codex';
  provider?: string;
  model?: string;
  effort?: string;
  fast?: boolean;
  maxSteps?: number;
  tokenBudget?: number;
};

export type ModelOption = {
  id: string;
  label: string;
  efforts?: string[];
  defaultEffort?: string;
  fast?: boolean;
};

/** Models by provider. A provider with no login or key isn't in it. */
export type ModelCatalog = Partial<Record<string, ModelOption[]>>;

export type GitHubAccount = {
  id: number;
  login: string | null;
  status: 'active' | 'suspended' | 'removed';
  manageUrl: string | null;
};

export type InstalledRepo = {
  owner: string;
  name: string;
  fullName: string;
  url: string;
  private: boolean;
  defaultBranch: string;
  pushedAt: string | null;
};
