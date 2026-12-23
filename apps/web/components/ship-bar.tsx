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

/** How long a new draft has to be on screen before a press can commit it. */
const UNREAD_MS = 700;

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
    untouched,
    edit,
    draft,
    forget,
  } = useDraft(session.id, ship.canCommit ? runId : null);
  const [error, setError] = useState<string>();
  const [doing, setDoing] = useState<'commit' | 'pr'>();
  /** What to do with a draft that just landed. */
  const [review, setReview] = useState<string>();
  const unread = useRef(false);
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
  const empty = text.trim() === '';
  const commitLabel = session.prUrl ? 'Commit and push' : 'Commit';

  const landed = (note: string) => {
    unread.current = true;
    setTimeout(() => {
      unread.current = false;
    }, UNREAD_MS);
    setReview(note);
  };

  const press = async (openPr: boolean, trigger: HTMLElement | null) => {
    if (!ship.canCommit || !empty) {
      // A press meant for the empty box can land just after the draft does.
      if (ship.canCommit && unread.current) return;
      send(openPr);
      return;
    }
    if (drafting) return;
    setDoing(openPr ? 'pr' : 'commit');
    setError(undefined);
    const drafted = await draft();
    if (!drafted) return;
    landed('Read it, press again');
    const at = document.activeElement;
    if (at === trigger || at === document.body) input.current?.focus();
  };

  const send = (openPr: boolean) => {
    setDoing(openPr ? 'pr' : 'commit');
    setError(undefined);
    setReview(undefined);
    start(async () => {
      const res = ship.canCommit
        ? await saveCommitAction(session.id, text, openPr)
        : await publishAction(session.id);
      if (res.error) setError(res.error);
      else if (ship.canCommit) forget();
    });
  };

  const note = drafting
    ? 'Writing a commit message'
    : review && ship.canCommit && !empty
      ? review
      : ship.text;
  const waiting = drafting && empty;
  const { Icon, cls } = LOOK[asking ? 'quiet' : waiting ? 'busy' : ship.tone];
  const busy = pending || waiting ? doing : undefined;
  const spin = <LoaderCircle aria-hidden className="size-4 animate-spin" />;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const { submitter } = e.nativeEvent as SubmitEvent;
        void press(!session.prUrl, submitter);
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
          onChange={(e) => {
            setReview(undefined);
            edit(e.target.value);
          }}
          onFocus={() => {
            if (!untouched) return;
            setDoing(undefined);
            void draft().then((ok) => {
              if (ok) landed('Draft ready to edit');
            });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && unread.current) e.preventDefault();
          }}
          onBlur={() => {
            if (!unread.current) setReview(undefined);
          }}
          disabled={!ship.canCommit || pending}
          aria-busy={drafting}
          placeholder={
            drafting
              ? 'Writing a commit message'
              : untouched
                ? 'Select this for a draft, or write your own'
                : ship.canCommit
                  ? `Write your own, or press ${commitLabel} for a draft`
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
            {asking ? 'Waiting for you' : note}
          </span>
        </p>
        {!session.prUrl || ship.canCommit ? (
          <button
            type="button"
            onClick={(e) => void press(false, e.currentTarget)}
            disabled={!ship.canCommit || pending}
            aria-disabled={waiting}
            className={button(session.prUrl ? 'brand' : 'secondary')}
          >
            {busy === 'commit' && spin}
            {commitLabel}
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
            disabled={!ship.canOpen || pending}
            aria-disabled={waiting}
            className={button('brand')}
          >
            {busy === 'pr' ? spin : <GitPullRequest aria-hidden className="size-4" />}
            {failed && !ship.canCommit ? 'Try the PR again' : 'Create PR'}
          </button>
        )}
      </div>
    </form>
  );
}
