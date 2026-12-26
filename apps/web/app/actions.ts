'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import {
  cancelRun,
  createCommit,
  createSession,
  decideApproval,
  disconnectGitHub,
  draftCommit,
  listBranches,
  publishSession,
  removeProviderKey,
  saveProviderKey,
  saveSettings,
  sendMessage,
  type ApiError,
} from '@/lib/api';
import { APP_NAME } from '@/lib/brand';
import { settingsUrl, startApproval } from '@/lib/github-flow';
import { requireSession } from '@/lib/session';
import { pickFrom } from '@/lib/models';
import type { Config, FormState, KeyedProviderId, RunMode } from '@/lib/types';

const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();

const MODES: RunMode[] = ['plan', 'confirm', 'edits', 'auto'];
const modeOf = (form: FormData): RunMode | undefined => {
  const mode = form.get('mode');
  return MODES.find((m) => m === mode);
};

/** The composer's pick. The API checks what's in it. */
function configOf(form: FormData): Config | undefined {
  const raw = text(form, 'config');
  if (!raw) return undefined;
  try {
    return JSON.parse(raw) as Config;
  } catch {
    return undefined;
  }
}

/** The next new chat opens with this pick. */
function remember(config: Config | undefined) {
  const pick = config && pickFrom(config);
  if (pick) after(() => saveSettings(pick));
}

const describe = (status: number, body: ApiError) =>
  body.issues?.map((i) => `${i.path || 'request'}: ${i.message}`).join(' · ') ??
  body.message ??
  body.error ??
  `request failed (${status})`;

export async function createSessionAction(_prev: FormState, form: FormData): Promise<FormState> {
  await requireSession();
  const fields = {
    repoUrl: text(form, 'repoUrl'),
    baseRef: text(form, 'baseRef'),
    message: text(form, 'message'),
  };
  const mode = modeOf(form);
  const config = configOf(form);
  const res = await createSession({
    message: fields.message,
    ...(config ? { config } : {}),
    ...(fields.repoUrl && mode ? { mode } : {}),
    ...(fields.repoUrl ? { repoUrl: fields.repoUrl } : {}),
    ...(fields.repoUrl && fields.baseRef ? { baseRef: fields.baseRef } : {}),
  });
  if (!res.ok) return { error: describe(res.status, res.body), fields };
  remember(config);
  refresh();
  redirect(`/sessions/${res.data.session.id}`);
}

export async function decideApprovalAction(
  id: string,
  decision: 'allow' | 'allow_turn' | 'deny',
): Promise<{ error?: string }> {
  await requireSession();
  const res = await decideApproval(id, decision);
  return res.ok ? {} : { error: describe(res.status, res.body) };
}

export async function connectGitHubAction(another: boolean): Promise<void> {
  await requireSession();
  redirect(await startApproval({ installed: false, pickAccount: another }));
}

export async function disconnectGitHubAction(id: number): Promise<void> {
  await requireSession();
  const res = await disconnectGitHub(id);
  // Already gone, say from another tab, is the state they asked for.
  redirect(settingsUrl(res.ok || res.status === 404 ? 'disconnected' : 'failed'));
}

export async function saveProviderKeyAction(
  provider: KeyedProviderId,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  await requireSession();
  const apiKey = text(form, 'apiKey');
  if (!apiKey) return { error: 'Paste a key first.' };
  const res = await saveProviderKey(provider, apiKey);
  if (!res.ok) {
    const malformed = res.body.issues?.some((i) => i.path === 'apiKey');
    return {
      error: malformed ? "That doesn't look like an API key." : describe(res.status, res.body),
    };
  }
  refresh();
  return { sent: Date.now() };
}

export async function removeProviderKeyAction(provider: KeyedProviderId): Promise<FormState> {
  await requireSession();
  const res = await removeProviderKey(provider);
  // Already gone, say from another tab, is the state they asked for.
  if (!res.ok && res.status !== 404) return { error: describe(res.status, res.body) };
  refresh();
  return { sent: Date.now() };
}

export async function branchesAction(
  owner: string,
  repo: string,
): Promise<{ branches?: string[]; error?: string }> {
  await requireSession();
  const res = await listBranches(owner, repo);
  return res.ok ? { branches: res.data.branches } : { error: describe(res.status, res.body) };
}

export async function sendMessageAction(
  sessionId: string,
  _prev: FormState,
  form: FormData,
): Promise<FormState> {
  await requireSession();
  const message = text(form, 'message');
  if (!message) return {};
  const config = configOf(form);
  const res = await sendMessage(sessionId, message, modeOf(form), config);
  if (!res.ok) {
    const error =
      res.status === 409
        ? `${APP_NAME} is still working on your last message.`
        : describe(res.status, res.body);
    return { error, fields: { message } };
  }
  remember(config);
  refresh();
  return { sent: Date.now() };
}

export async function cancelRunAction(id: string): Promise<void> {
  await requireSession();
  await cancelRun(id);
  refresh();
}

export async function publishAction(sessionId: string): Promise<FormState> {
  await requireSession();
  const res = await publishSession(sessionId);
  if (!res.ok) return { error: describe(res.status, res.body) };
  refresh();
  return { sent: Date.now() };
}

export async function draftCommitAction(
  sessionId: string,
): Promise<{ message?: string; error?: string }> {
  await requireSession();
  const res = await draftCommit(sessionId);
  return res.ok ? { message: res.data.message } : { error: describe(res.status, res.body) };
}

export async function saveCommitAction(
  sessionId: string,
  message: string,
  openPullRequest: boolean,
): Promise<{ error?: string }> {
  await requireSession();
  const saved = await createCommit(sessionId, message);
  if (!saved.ok) return { error: describe(saved.status, saved.body) };
  if (openPullRequest) {
    const published = await publishSession(sessionId);
    if (!published.ok) {
      refresh();
      return {
        error: `Committed, but the pull request wasn't started: ${describe(published.status, published.body)}`,
      };
    }
  }
  refresh();
  return {};
}
