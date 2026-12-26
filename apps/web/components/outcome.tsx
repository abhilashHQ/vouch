import { Package, Square, X } from 'lucide-react';
import Link from 'next/link';
import { plainOutput } from '@/lib/format';
import type { Run } from '@/lib/types';
import { button } from '@/lib/ui';
import { Note, Output } from './note';

const TITLES: Record<string, string> = {
  apply_failed: 'The branch changed under this chat',
  disk_limit: 'The sandbox ran out of disk space',
  diff_too_large: 'The changes are too big to save',
  budget: 'This turn hit its token limit',
  budget_exhausted: "Today's model budget is used up",
  max_steps: 'This turn hit its step limit',
  clone_failed: "Couldn't clone the repository",
  setup_failed: "The dependencies didn't install",
  codex_failed: 'Codex returned an error',
  llm_auth: "There's no working API key for this model",
  plan_changed_files: 'A Plan turn changed files, so it was thrown away',
};

export const failureTitle = (kind: string | null) =>
  (kind && TITLES[kind]) ??
  (kind?.startsWith('llm_') ? 'The model provider returned an error' : "This turn didn't finish");

/** What ended a turn that didn't succeed. Failing tests are shown by the verify card. */
export function Outcome({ run }: { run: Run }) {
  if (run.status === 'cancelled') {
    return (
      <>
        <p className="flex h-7 items-center gap-2 text-[13px] text-muted">
          <Square aria-hidden className="size-4 text-faint" /> Stopped
        </p>
        <p className="text-muted">
          {run.repoUrl
            ? "This turn's edits weren't saved. Reply to carry on from the turn before it."
            : 'Reply to carry on.'}
        </p>
      </>
    );
  }
  if (run.status === 'succeeded' || (run.verify && run.failureKind === 'tests_failed')) return null;

  const limit = run.failureKind === 'budget' || run.failureKind === 'max_steps';
  const moved = run.failureKind === 'apply_failed';
  const keyless = run.failureKind === 'llm_auth';
  return (
    <Note
      tone={limit ? 'wait' : 'bad'}
      Icon={limit ? Package : X}
      title={failureTitle(run.failureKind)}
    >
      <p>
        {moved
          ? 'Was its pull request merged? A new chat starts from the branch as it is now.'
          : keyless
            ? 'Check the key in settings, or reply with another model.'
            : !run.repoUrl
              ? 'Reply to try again.'
              : run.diff !== null
                ? 'Its changes so far are kept. Reply to continue.'
                : "This turn's edits weren't saved. Reply to try again."}
      </p>
      {run.failureDetail && !limit && (
        <Output className="max-h-56 whitespace-pre-wrap">{plainOutput(run.failureDetail)}</Output>
      )}
      {keyless && (
        <Link href="/settings" className={`${button('secondary')} justify-self-start`}>
          Open settings
        </Link>
      )}
      {moved && (
        <Link href="/chat" className={`${button('secondary')} justify-self-start`}>
          Start a new chat
        </Link>
      )}
    </Note>
  );
}
