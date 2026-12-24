/** The commit message kept for a chat: the turn it's for, what's in the box, and the model's draft. */
export type SavedDraft = { runId: string; text: string; draft?: string };

type Result = { message?: string; error?: string };

const storageKey = (sessionId: string) => `tarebox.draft.${sessionId}`;
const listeners = new Set<() => void>();
const inFlight = new Map<string, Promise<string | null>>();
/** Holds the drafts when the browser won't store them. */
const memory = new Map<string, string>();

export function readRaw(sessionId: string): string | null {
  const key = storageKey(sessionId);
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

export function parseDraft(raw: string | null, runId: string | null): SavedDraft | null {
  if (!raw || !runId) return null;
  try {
    const saved = JSON.parse(raw) as SavedDraft;
    return saved.runId === runId ? saved : null;
  } catch {
    return null;
  }
}

const read = (sessionId: string, runId: string) => parseDraft(readRaw(sessionId), runId);

function write(sessionId: string, draft: SavedDraft) {
  const key = storageKey(sessionId);
  const raw = JSON.stringify(draft);
  try {
    localStorage.setItem(key, raw);
    memory.delete(key);
  } catch {
    memory.set(key, raw);
  }
  listeners.forEach((l) => l());
}

export function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export function saveText(sessionId: string, runId: string, text: string) {
  write(sessionId, { ...read(sessionId, runId), runId, text });
}

export function forget(sessionId: string) {
  const key = storageKey(sessionId);
  memory.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {}
  listeners.forEach((l) => l());
}

/**
 * Puts the turn's draft in an empty box and resolves to an error, or null. The model is asked once per
 * turn: a draft it already wrote is put back, and calls made while it is writing share the answer. Text
 * typed in the meantime wins.
 */
export function fillDraft(
  sessionId: string,
  runId: string,
  ask: () => Promise<Result>,
): Promise<string | null> {
  const put = (draft: string) => {
    const typed = read(sessionId, runId)?.text ?? '';
    write(sessionId, { runId, draft, text: typed.trim() ? typed : draft });
  };
  const known = read(sessionId, runId)?.draft;
  if (known) {
    put(known);
    return Promise.resolve(null);
  }
  const running = inFlight.get(runId);
  if (running) return running;

  const failed = "Couldn't draft a message. Write your own.";
  const call = ask()
    .then(
      ({ message, error }) => {
        if (message) put(message);
        return message ? null : (error ?? failed);
      },
      () => failed,
    )
    .finally(() => inFlight.delete(runId));
  inFlight.set(runId, call);
  return call;
}
