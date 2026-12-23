import type { Commit, Finding, Run, Session, VerifyResult } from './types';

export type Ship = {
  tone: 'busy' | 'ok' | 'bad' | 'quiet';
  text: string;
  /** There is something new to commit, and nothing stops it. */
  canCommit: boolean;
  /** A pull request can be opened (committing first when `canCommit`), or a failed push retried. */
  canOpen: boolean;
};

export const testTotal = (v: VerifyResult) => (v.passed ?? 0) + (v.failed ?? 0);

const tests = (n: number) => `${n.toLocaleString('en-US')} test${n === 1 ? '' : 's'}`;

function tested(work: Run): string {
  const v = work.verify;
  if (!v) return 'Not tested';
  return v.passed === undefined ? 'Tests passed' : `${tests(v.passed)} passed`;
}

export function publishing(session: Pick<Session, 'publishState'>): boolean {
  return session.publishState === 'queued' || session.publishState === 'pushing';
}

const committedDiff = (turns: readonly Run[], commits: readonly Commit[]) => {
  const last = commits.at(-1);
  return last ? (turns.find((t) => t.turn === last.turn)?.diff ?? '') : '';
};

/** Mirrors the API's commit and publish rules, so no button is offered that it would refuse. */
export function shipState(
  session: Session & { turns: Run[]; commits: Commit[] },
  working: boolean,
): Ship {
  const stuck = (tone: Ship['tone'], text: string): Ship => ({
    tone,
    text,
    canCommit: false,
    canOpen: false,
  });
  if (working) return stuck('busy', 'Still working');
  if (publishing(session)) return stuck('busy', session.prNumber ? 'Pushing' : 'Opening the PR');

  const work = session.turns.filter((t) => t.mode !== 'plan').at(-1);
  if (!work) return stuck('quiet', 'Nothing to commit yet');
  if (work.failureKind === 'tests_failed') {
    const failed = work.verify?.failed;
    return stuck('bad', failed ? `${tests(failed)} failed` : 'Tests failed');
  }
  if (work.status === 'cancelled') return stuck('quiet', 'Stopped before testing');
  if (work.status !== 'succeeded') return stuck('quiet', "The last turn didn't finish");
  if (blocks(work.checks ?? []).length > 0) return stuck('bad', 'Blocked by checks');

  const committed = committedDiff(session.turns, session.commits);
  const fresh = !!work.diff && work.diff !== committed;
  const text = session.prNumber
    ? fresh
      ? tested(work)
      : 'Pull request opened'
    : fresh
      ? tested(work)
      : session.commits.length > 0
        ? 'Committed'
        : 'Nothing to commit yet';
  return {
    tone: fresh && !work.verify ? 'quiet' : fresh || session.commits.length > 0 ? 'ok' : 'quiet',
    text,
    canCommit: fresh,
    canOpen: fresh
      ? !session.prNumber
      : session.commits.length > 0 && (!session.prNumber || session.publishState === 'failed'),
  };
}

export const blocks = (findings: readonly Finding[]) =>
  findings.filter((f) => f.severity === 'block');
export const warnings = (findings: readonly Finding[]) =>
  findings.filter((f) => f.severity === 'warn');
