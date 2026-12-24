import { repoName } from './format';
import type { SessionSummary } from './types';

export type ChatState =
  | 'queued'
  | 'working'
  | 'waiting'
  | 'failed'
  | 'blocked'
  | 'publish_failed'
  | 'publishing'
  | 'pr'
  | 'stopped'
  | 'answered'
  | 'idle';

type Chat = Pick<
  SessionSummary,
  'lastStatus' | 'publishState' | 'prNumber' | 'repoUrl' | 'blocked'
>;

export function chatState(chat: Chat): ChatState {
  switch (chat.lastStatus) {
    case 'waiting':
      return 'waiting';
    case 'queued':
      return 'queued';
    case 'running':
      return 'working';
    case 'failed':
    case 'error':
      return 'failed';
  }
  if (chat.publishState === 'queued' || chat.publishState === 'pushing') return 'publishing';
  if (chat.blocked) return 'blocked';
  if (chat.publishState === 'failed') return 'publish_failed';
  if (chat.prNumber) return 'pr';
  if (chat.lastStatus === 'cancelled') return 'stopped';
  return chat.lastStatus === 'succeeded' ? 'answered' : 'idle';
}

const NEEDS_YOU: readonly ChatState[] = ['waiting', 'failed', 'blocked', 'publish_failed'];

export type ChatGroup<T> = { key: string; repo: string | null; needsYou: boolean; chats: T[] };

/** Chats waiting on a person first, then the rest by repo, in the order the list came in. */
export function groupChats<T extends Chat>(chats: readonly T[]): ChatGroup<T>[] {
  const waiting: ChatGroup<T> = { key: 'needs-you', repo: null, needsYou: true, chats: [] };
  const repos = new Map<string, ChatGroup<T>>();
  for (const chat of chats) {
    if (NEEDS_YOU.includes(chatState(chat))) {
      waiting.chats.push(chat);
      continue;
    }
    const repo = chat.repoUrl ? repoName(chat.repoUrl) : null;
    const key = repo ?? 'no-repo';
    const group = repos.get(key) ?? { key, repo, needsYou: false, chats: [] };
    group.chats.push(chat);
    repos.set(key, group);
  }
  return [...(waiting.chats.length > 0 ? [waiting] : []), ...repos.values()];
}
