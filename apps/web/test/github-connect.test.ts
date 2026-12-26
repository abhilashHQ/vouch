import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { afterApproval, newApproval, noticeOf, readPending } from '../lib/github-connect';

const none = { connected: [], taken: [], organizations: [] };

describe('connecting GitHub', () => {
  it('gives every approval its own state and a matching PKCE pair', () => {
    const a = newApproval(false);
    const b = newApproval(false);
    expect(a.pending.state).not.toBe(b.pending.state);
    expect(a.pending.verifier).toMatch(/^[\w-]{43}$/);
    expect(a.challenge).toBe(createHash('sha256').update(a.pending.verifier).digest('base64url'));
  });

  it('reads back what it stored and nothing else', () => {
    const { pending } = newApproval(true);
    expect(readPending(JSON.stringify(pending))).toEqual(pending);
    expect(readPending('{"step":"install"}')).toEqual({ step: 'install' });
    for (const bad of [undefined, '', 'null', '{}', '{"step":"approve"}', 'nope']) {
      expect(readPending(bad)).toBeNull();
    }
    expect(readPending('{"step":"approve","state":"","verifier":"v"}')).toBeNull();
  });

  it('sends people to install the App once, then says what is wrong', () => {
    expect(afterApproval({ ...none, connected: ['me'] }, false)).toBe('connected');
    expect(afterApproval({ ...none, taken: ['me'] }, false)).toBe('taken');
    expect(afterApproval(none, false)).toBe('install');
    expect(afterApproval(none, true)).toBe('missing');
    expect(afterApproval({ ...none, organizations: ['acme'] }, true)).toBe('organization');
  });

  it('shows only notices it knows', () => {
    expect(noticeOf('denied')?.bad).toBe(false);
    for (const bad of ['toString', '<b>', undefined, ['connected']])
      expect(noticeOf(bad)).toBeNull();
  });
});
