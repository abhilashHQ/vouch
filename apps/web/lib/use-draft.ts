'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { draftCommitAction } from '@/app/actions';
import { fillDraft, forget, parseDraft, readRaw, saveText, subscribe } from './draft';

type Status = { runId: string; drafting: boolean; error?: string };

/**
 * The commit message for a turn. Drafting is a model call, so nothing here asks for one until `draft`
 * is called. Pass null when there is nothing to commit.
 */
export function useDraft(sessionId: string, runId: string | null) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(sessionId),
    () => null,
  );
  const saved = useMemo(() => parseDraft(raw, runId), [raw, runId]);
  const [last, setLast] = useState<Status | null>(null);
  const status = last?.runId === runId ? last : null;

  return {
    text: saved?.text ?? '',
    error: status?.error,
    drafting: status?.drafting ?? false,
    /** Nothing was drafted, typed or refused for this turn yet. */
    untouched: runId !== null && !saved && !status,
    edit(text: string) {
      if (!runId) return;
      setLast((s) => (s?.drafting ? s : null));
      saveText(sessionId, runId, text);
    },
    /** Resolves to whether the box now has a message in it. */
    async draft(): Promise<boolean> {
      if (!runId) return false;
      setLast({ runId, drafting: true });
      const error = await fillDraft(sessionId, runId, () => draftCommitAction(sessionId));
      setLast((s) =>
        s?.runId === runId ? { runId, drafting: false, ...(error ? { error } : {}) } : s,
      );
      return error === null;
    },
    forget: () => forget(sessionId),
  };
}
