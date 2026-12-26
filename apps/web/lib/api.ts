import 'server-only';
import { cacheLife } from 'next/cache';
import { connection } from 'next/server';
import type { Linked } from './github-connect';
import {
  ACTIVE,
  type Commit,
  type GitHubAccount,
  type Config,
  type InstalledRepo,
  type KeyedProviderId,
  type ModelCatalog,
  type ProviderKey,
  type Run,
  type RunEvent,
  type RunMode,
  type RunStatus,
  type Session,
  type SessionSummary,
  type SessionWithTurns,
  type Settings,
} from './types';

export const API_URL = process.env.API_URL ?? 'http://localhost:3001';

export function apiHeaders(init?: HeadersInit) {
  const headers = new Headers(init);
  const key = process.env.DEFAULT_TENANT_API_KEY;
  if (!key) throw new Error('DEFAULT_TENANT_API_KEY is not set');
  headers.set('authorization', `Bearer ${key}`);
  return headers;
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; status: number; body: ApiError };

export type ApiError = {
  error?: string;
  message?: string;
  issues?: { path: string; message: string }[];
};

const UNREACHABLE: ApiError = {
  error: 'api_unreachable',
  message: "Can't reach the API. Is it running?",
};

async function request<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      ...init,
      headers: apiHeaders({ 'content-type': 'application/json', ...init?.headers }),
    });
  } catch {
    return { ok: false, status: 503, body: UNREACHABLE };
  }
  const body = (await res.json().catch(() => null)) as unknown;
  if (res.ok && body !== null) return { ok: true, data: body as T };
  return {
    ok: false,
    status: res.ok ? 502 : res.status,
    body: (body as ApiError | null) ?? { error: `http_${res.status}` },
  };
}

/**
 * Waits for a real request first. A build has no API to ask, and the error it got would be served
 * as the page.
 */
async function call<T>(path: string, init?: RequestInit): Promise<ApiResult<T>> {
  await connection();
  return request<T>(path, init);
}

export const getRun = (id: string) => call<{ run: Run }>(`/runs/${id}`);

type RunEvents = { attempt: number; status: string; events: RunEvent[] };

const eventsPath = (id: string) => `/runs/${id}/events?limit=1000`;
export const getRunEvents = (id: string) => call<RunEvents>(eventsPath(id));

async function finishedRunEvents(id: string): Promise<RunEvents> {
  'use cache';
  cacheLife('max');
  const res = await request<RunEvents>(eventsPath(id));
  if (!res.ok) throw new Error(`run ${id} events: ${res.status}`);
  return res.data;
}

export async function runEventsFor(run: {
  id: string;
  status: RunStatus;
}): Promise<ApiResult<RunEvents>> {
  if (ACTIVE.includes(run.status)) return getRunEvents(run.id);
  try {
    return { ok: true, data: await finishedRunEvents(run.id) };
  } catch {
    return getRunEvents(run.id);
  }
}

export const cancelRun = (id: string) =>
  call<{ run: Run }>(`/runs/${id}/cancel`, { method: 'POST' });
export const listSessions = () => call<{ sessions: SessionSummary[] }>('/sessions?limit=200');
export const getSession = (id: string) => call<{ session: SessionWithTurns }>(`/sessions/${id}`);
export const createSession = (body: unknown) =>
  call<{ session: Session; run: Run }>('/sessions', {
    method: 'POST',
    body: JSON.stringify(body),
  });
export const draftCommit = (id: string) =>
  call<{ message: string }>(`/sessions/${id}/commits/draft`, { method: 'POST' });
export const createCommit = (id: string, message: string) =>
  call<{ commit: Commit }>(`/sessions/${id}/commits`, {
    method: 'POST',
    body: JSON.stringify({ message }),
  });
export const publishSession = (id: string) =>
  call<{ session: Session }>(`/sessions/${id}/publish`, { method: 'POST' });
export const sendMessage = (id: string, message: string, mode?: RunMode, config?: Config) =>
  call<{ run: Run }>(`/sessions/${id}/messages`, {
    method: 'POST',
    body: JSON.stringify({ message, mode, config }),
  });
export const listModels = () => call<{ models: ModelCatalog }>('/models');
export const listProviderKeys = () =>
  call<{ keys: ProviderKey[]; canSave: boolean }>('/provider-keys');
export const saveProviderKey = (provider: KeyedProviderId, apiKey: string) =>
  call<{ key: ProviderKey; models: number }>(`/provider-keys/${encodeURIComponent(provider)}`, {
    method: 'PUT',
    body: JSON.stringify({ apiKey }),
  });
export const removeProviderKey = (provider: KeyedProviderId) =>
  call<{ removed: string }>(`/provider-keys/${encodeURIComponent(provider)}`, {
    method: 'DELETE',
  });
export const getSettings = () => call<{ settings: Settings }>('/settings');
export const saveSettings = (settings: Settings) =>
  call<{ settings: Settings }>('/settings', { method: 'PUT', body: JSON.stringify(settings) });
export const listRepos = () =>
  call<{
    accounts: GitHubAccount[];
    repos: InstalledRepo[];
    installUrl: string;
    canConnect: boolean;
  }>('/github/repos');
export const authorizeGitHub = (query: Record<string, string>) =>
  call<{ url: string }>(`/github/authorize?${new URLSearchParams(query)}`);
export const approveGitHub = (body: { code: string; redirectUri: string; codeVerifier: string }) =>
  call<Linked & { installUrl: string }>('/github/accounts', {
    method: 'POST',
    body: JSON.stringify(body),
  });
export const disconnectGitHub = (id: number) =>
  call<{ disconnected: number }>(`/github/accounts/${id}`, { method: 'DELETE' });
export const listBranches = (owner: string, repo: string) =>
  call<{ branches: string[] }>(
    `/github/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/branches`,
  );
export const decideApproval = (id: string, decision: 'allow' | 'allow_turn' | 'deny') =>
  call<{ approval: unknown }>(`/approvals/${id}`, {
    method: 'POST',
    body: JSON.stringify({ decision }),
  });
