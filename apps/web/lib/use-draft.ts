'use client';

import { useCallback, useEffect, useState } from 'react';
import { draftCommitAction } from '@/app/actions';

type Draft = { key: string; text: string; error?: string };

const storageKey = (runId: string) => `vouch.draft.${runId}`;
const inFlight = new Map<string, ReturnType<typeof draftCommitAction>>();

function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, text: string) {
  try {
    sessionStorage.setItem(key, text);
  } catch {}
}

/**
 * The commit message for a turn. Drafting is a model call, so it happens once per turn and the text,
 * with any edits, stays in the tab. Pass null when there is nothing to commit.
 */
export function useDraft(sessionId: string, runId: string | null) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const key = runId ? storageKey(runId) : '';

  useEffect(() => {
    if (!key) return;
    let current = true;
    const saved = read(key);
    const load =
      saved !== null
        ? Promise.resolve({ message: saved })
        : (inFlight.get(key) ?? draftCommitAction(sessionId).finally(() => inFlight.delete(key)));
    if (saved === null) inFlight.set(key, load);
    void load.then(
      (res: { message?: string; error?: string }) => {
        if (res.message) write(key, res.message);
        if (current)
          setDraft({ key, text: res.message ?? '', ...(res.error ? { error: res.error } : {}) });
      },
      () => {
        if (current)
          setDraft({ key, text: '', error: "Couldn't draft a message. Write your own." });
      },
    );
    return () => {
      current = false;
    };
  }, [key, sessionId]);

  const edit = useCallback(
    (text: string) => {
      write(key, text);
      setDraft({ key, text });
    },
    [key],
  );

  const mine = draft?.key === key ? draft : null;
  return { text: mine?.text ?? '', error: mine?.error, drafting: !!key && !mine, edit };
}
