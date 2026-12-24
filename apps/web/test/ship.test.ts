import { describe, expect, it } from 'vitest';
import { shipState } from '../lib/ship';
import { commit, run, session } from './helpers';

const off = { canCommit: false, canOpen: false };

describe('shipState', () => {
  it('offers both when the latest change passed', () => {
    expect(shipState(session([run()]), false)).toEqual({
      tone: 'ok',
      text: '162 tests passed',
      canCommit: true,
      canOpen: true,
    });
  });

  it('says so when nothing tested the change', () => {
    expect(shipState(session([run({ verify: null })]), false)).toMatchObject({
      tone: 'quiet',
      text: 'Not tested',
      canCommit: true,
    });
  });

  it.each([
    [run({ status: 'failed', failureKind: 'tests_failed' }), 'Tests failed'],
    [run({ status: 'cancelled' }), 'Stopped before testing'],
    [run({ status: 'failed', failureKind: 'budget' }), "The last turn didn't finish"],
    [
      run({ checks: [{ kind: 'secret', severity: 'block', file: '.env', message: '' }] }),
      'Blocked by checks',
    ],
    [run({ mode: 'plan', diff: null }), 'Nothing to commit yet'],
  ])('offers nothing after a turn that cannot ship (%#)', (turn, text) => {
    expect(shipState(session([turn]), false)).toMatchObject({ ...off, text });
  });

  it('offers nothing while a turn runs or a push is on its way', () => {
    expect(shipState(session([run()]), true)).toMatchObject(off);
    expect(shipState(session([run()], [], { publishState: 'queued' }), false)).toMatchObject(off);
  });

  it('looks past a Plan turn to the change before it', () => {
    const turns = [run(), run({ turn: 2, mode: 'plan', diff: null, verify: null })];
    expect(shipState(session(turns), false).canCommit).toBe(true);
  });

  it('opens a pull request from commits alone', () => {
    expect(shipState(session([run()], [commit(1)]), false)).toMatchObject({
      text: 'Committed',
      canCommit: false,
      canOpen: true,
    });
  });

  it('commits to a pull request that is already open, without offering another', () => {
    const turns = [run(), run({ turn: 2, diff: 'diff two' })];
    const open = { prNumber: 7, publishState: 'pushed' } as const;
    expect(shipState(session(turns, [commit(1)], open), false)).toMatchObject({
      canCommit: true,
      canOpen: false,
    });
    expect(shipState(session([run()], [commit(1)], open), false)).toMatchObject(off);
  });

  it('can retry a push that failed', () => {
    const failed = { prNumber: 7, publishState: 'failed' } as const;
    expect(shipState(session([run()], [commit(1)], failed), false).canOpen).toBe(true);
  });
});
