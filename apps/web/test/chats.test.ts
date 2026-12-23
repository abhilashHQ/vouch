import { describe, expect, it } from 'vitest';
import { chatState, groupChats } from '../lib/chats';
import type { SessionSummary } from '../lib/types';

type Chat = Pick<SessionSummary, 'lastStatus' | 'publishState' | 'prNumber' | 'repoUrl'>;
const chat = (over: Partial<Chat> = {}): Chat => ({
  lastStatus: 'succeeded',
  publishState: null,
  prNumber: null,
  repoUrl: 'https://github.com/acme/shop',
  ...over,
});

describe('chatState', () => {
  it.each([
    [{ lastStatus: 'waiting' }, 'waiting'],
    [{ lastStatus: 'running', prNumber: 1 }, 'working'],
    [{ lastStatus: 'error' }, 'failed'],
    [{ lastStatus: 'failed', prNumber: 1 }, 'failed'],
    [{ publishState: 'failed', prNumber: 1 }, 'publish_failed'],
    [{ publishState: 'pushing' }, 'publishing'],
    [{ publishState: 'pushed', prNumber: 1 }, 'pr'],
    [{ lastStatus: 'cancelled' }, 'stopped'],
    [{}, 'answered'],
    [{ lastStatus: null }, 'idle'],
  ] as const)('%j is %s', (over, state) => {
    expect(chatState(chat(over))).toBe(state);
  });
});

describe('groupChats', () => {
  it('lifts chats that need a person out of their repo, and keeps the order', () => {
    const waiting = chat({ lastStatus: 'waiting' });
    const shop = chat();
    const mailer = chat({ repoUrl: 'https://github.com/acme/mailer.git' });
    const none = chat({ repoUrl: null });
    const groups = groupChats([shop, waiting, mailer, none]);
    expect(groups.map((g) => [g.repo, g.needsYou, g.chats])).toEqual([
      [null, true, [waiting]],
      ['acme/shop', false, [shop]],
      ['acme/mailer', false, [mailer]],
      [null, false, [none]],
    ]);
  });

  it('has no "Needs you" group when nothing does', () => {
    expect(groupChats([chat()]).some((g) => g.needsYou)).toBe(false);
  });
});
