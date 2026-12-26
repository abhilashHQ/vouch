import type { KeyedProvider } from '@tarebox/llm';
import { z } from 'zod';

const RUN_STATUSES = [
  'queued',
  'running',
  'waiting',
  'succeeded',
  'failed',
  'error',
  'cancelled',
] as const;

const repoUrl = z.url({ protocol: /^(https|file)$/ });

const effort = z.string().regex(/^[a-z]{1,20}$/);

const limits = {
  maxSteps: z.number().int().min(1).max(100).optional(),
  tokenBudget: z.number().int().min(10_000).max(5_000_000).optional(),
};

const config = z.strictObject({
  engine: z.enum(['tarebox', 'codex']).optional(),
  provider: z.enum(['mock', 'anthropic', 'openai', 'gemini', 'openrouter']).optional(),
  model: z.string().min(1).max(200).optional(),
  effort: effort.optional(),
  fast: z.boolean().optional(),
  ...limits,
});

const repoFields = {
  repoUrl,
  baseRef: z.string().trim().min(1).max(200).optional(),
  config: config.default({}),
};

const message = z.string().trim().min(1).max(20_000);
const mode = z.enum(['plan', 'confirm', 'edits', 'auto']).optional();

export const decisionBody = z.strictObject({ decision: z.enum(['allow', 'allow_turn', 'deny']) });

export const createRunBody = z.strictObject({
  ...repoFields,
  task: z.string().trim().min(1).max(10_000),
  testCommand: z.string().trim().min(1).max(1000),
});

const KEYED = [
  'gemini',
  'anthropic',
  'openai',
  'openrouter',
] as const satisfies readonly KeyedProvider[];

export const providerParam = z.object({ provider: z.enum(KEYED) });

export const providerKeyBody = z.strictObject({
  apiKey: z
    .string()
    .trim()
    .regex(/^[\x21-\x7e]{16,500}$/, 'is not an API key'),
});

export const settingsBody = z.strictObject({
  provider: z.enum([...KEYED, 'codex']).optional(),
  model: z.string().trim().min(1).max(200).optional(),
  effort: effort.optional(),
  fast: z.boolean().optional(),
  ...limits,
});

export const repoParams = z.object({
  owner: z.string().regex(/^[A-Za-z0-9_.-]+$/),
  repo: z.string().regex(/^[A-Za-z0-9_.-]+$/),
});

const redirectUri = z.url({ protocol: /^https?$/ }).max(2000);
const urlSafe = z.string().regex(/^[\w.~-]{43,128}$/);

export const githubAuthorizeQuery = z.object({
  state: urlSafe,
  redirectUri,
  codeChallenge: urlSafe,
  pickAccount: z.stringbool().optional(),
});

export const githubApprovalBody = z.strictObject({
  code: z.string().min(1).max(200),
  redirectUri,
  codeVerifier: urlSafe,
});

export const installationParam = z.object({ id: z.coerce.number().int().positive() });

export const createSessionBody = z.strictObject({
  ...repoFields,
  repoUrl: repoUrl.optional(),
  message,
  mode,
  testCommand: z.string().trim().min(1).max(1000).optional(),
});

export const sendMessageBody = z.strictObject({ message, mode, config: config.optional() });

export const commitBody = z.strictObject({ message: z.string().trim().min(1).max(5000) });

export const listSessionsQuery = z.object({
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const listRunsQuery = z.object({
  status: z.enum(RUN_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export const runIdParam = z.object({ id: z.uuid() });

export const listEventsQuery = z.object({
  attempt: z.coerce.number().int().min(1).optional(),
  afterSeq: z.coerce.number().int().min(-1).optional(),
  limit: z.coerce.number().int().min(1).max(1000).optional(),
});

export const streamQuery = z.object({
  attempt: z.coerce.number().int().min(0).optional(),
  after: z.coerce.number().int().min(-1).optional(),
});

export const definedOnly = <T extends Record<string, unknown>>(obj: T) =>
  Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as {
    [K in keyof T]: Exclude<T[K], undefined>;
  };
