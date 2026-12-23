'use client';

import {
  CircleCheck,
  CircleDashed,
  ExternalLink,
  GitPullRequest,
  LoaderCircle,
  Lock,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { publishAction, saveCommitAction } from '@/app/actions';
import type { Ship } from '@/lib/ship';
import type { Session } from '@/lib/types';
import { button, field } from '@/lib/ui';
import { useDraft } from '@/lib/use-draft';
import { grow } from './composer';
import { useLiveRun } from './live-run';

const LOOK: Record<Ship['tone'], { Icon: LucideIcon; cls: string }> = {
  busy: { Icon: LoaderCircle, cls: 'text-faint animate-spin' },
  ok: { Icon: CircleCheck, cls: 'text-ok' },
  bad: { Icon: Lock, cls: 'text-bad' },
  quiet: { Icon: CircleDashed, cls: 'text-faint' },
};

export function ShipBar({
  session,
  ship,
  runId,
}: {
  session: Session;
  ship: Ship;
  /** The turn a commit would record. */
  runId: string | null;
}) {
  const live = useLiveRun();
  const asking = !!(live?.approval || live?.waiting);
  const {
    text,
    error: draftError,
    drafting,
    edit,
  } = useDraft(session.id, ship.canCommit ? runId : null);
  const [error, setError] = useState<string>();
  const [doing, setDoing] = useState<'commit' | 'pr'>();
  const [pending, start] = useTransition();
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = input.current;
    if (!el) return;
    const fit = () => grow(el, 120);
    fit();
    // On a phone this mounts hidden, where nothing has a height yet.
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  const failed = session.publishState === 'failed';
  const problem = error ?? draftError ?? (failed ? session.publishError : null);
  const canSend = ship.canCommit && !drafting && !pending && text.trim() !== '';

  const send = (openPr: boolean) => {
    setDoing(openPr ? 'pr' : 'commit');
    setError(undefined);
    start(async () => {
      const res = ship.canCommit
        ? await saveCommitAction(session.id, text, openPr)
        : await publishAction(session.id);
      if (res.error) setError(res.error);
    });
  };

  const { Icon, cls } = LOOK[asking ? 'quiet' : ship.tone];
  const spin = <LoaderCircle aria-hidden className="size-4 animate-spin" />;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send(!session.prUrl);
      }}
      className="sticky bottom-0 grid grid-cols-1 gap-3 border-t border-line bg-surface p-4 text-[13px] leading-5"
    >
      <div className="grid grid-cols-1 gap-1">
        <label htmlFor="commit-message" className="text-xs text-muted">
          Commit message
        </label>
        <textarea
          id="commit-message"
          ref={input}
          rows={1}
          value={ship.canCommit ? text : ''}
          onChange={(e) => edit(e.target.value)}
          disabled={!ship.canCommit || drafting || pending}
          placeholder={
            drafting
              ? 'Writing a commit message'
              : ship.canCommit
                ? 'Say what changed'
                : 'Drafted when there is something to commit'
          }
          spellCheck
          className={`${field} no-scrollbar block min-h-9 resize-none py-[7px]`}
        />
      </div>
      {problem && ship.tone !== 'busy' && (
        <p role="alert" className="text-xs whitespace-pre-line text-bad">
          {problem}
        </p>
      )}
      <div className="flex min-h-8 flex-wrap items-center justify-end gap-2">
        <p role="status" className="mr-auto flex min-w-0 items-center gap-2">
          <Icon aria-hidden className={`size-4 shrink-0 ${cls}`} />
          <span
            className={`truncate ${ship.tone === 'quiet' || ship.tone === 'busy' ? 'text-muted' : ''}`}
          >
            {asking ? 'Waiting for you' : ship.text}
          </span>
        </p>
        {!session.prUrl || ship.canCommit ? (
          <button
            type="button"
            onClick={() => send(false)}
            disabled={!canSend}
            className={button(session.prUrl ? 'brand' : 'secondary')}
          >
            {pending && doing === 'commit' && spin}
            {session.prUrl ? 'Commit and push' : 'Commit'}
          </button>
        ) : null}
        {session.prUrl ? (
          <>
            {ship.canOpen && (
              <button type="submit" disabled={pending} className={button('brand')}>
                {pending && spin}
                Try the push again
              </button>
            )}
            <a
              href={session.prUrl}
              target="_blank"
              rel="noreferrer"
              className={button('secondary')}
            >
              View #{session.prNumber}
              <ExternalLink aria-hidden className="size-3.5" />
            </a>
          </>
        ) : (
          <button
            type="submit"
            disabled={!ship.canOpen || pending || (ship.canCommit && !canSend)}
            className={button('brand')}
          >
            {pending && doing === 'pr' ? spin : <GitPullRequest aria-hidden className="size-4" />}
            {failed && !ship.canCommit ? 'Try the PR again' : 'Create PR'}
          </button>
        )}
      </div>
    </form>
  );
}
