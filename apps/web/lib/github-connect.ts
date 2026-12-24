import { createHash, randomBytes } from 'node:crypto';

export const CONNECT_COOKIE = 'tarebox_github';

/** What this browser is waiting for: an approval it asked for, or the App being installed. */
export type Pending =
  { step: 'approve'; state: string; verifier: string; installed: boolean } | { step: 'install' };

export type Linked = { connected: string[]; taken: string[]; organizations: string[] };

export const NOTICES = {
  connected: { text: 'GitHub is connected.', bad: false },
  disconnected: {
    text: 'Disconnected. To remove the App as well, uninstall it on GitHub.',
    bad: false,
  },
  denied: { text: 'You cancelled on GitHub, so nothing changed.', bad: false },
  expired: { text: 'That GitHub approval expired. Connect again.', bad: true },
  failed: { text: "GitHub didn't finish connecting. Try again.", bad: true },
  taken: { text: 'That account is already connected to another workspace.', bad: true },
  organization: {
    text: "Organizations can't be connected yet. Install the App on your personal account.",
    bad: true,
  },
  missing: { text: "The App isn't installed on your account yet. Connect again.", bad: true },
} as const;

export type Notice = keyof typeof NOTICES;

export const noticeOf = (value: unknown) =>
  typeof value === 'string' && Object.hasOwn(NOTICES, value) ? NOTICES[value as Notice] : null;

export function newApproval(installed: boolean) {
  const secret = () => randomBytes(32).toString('base64url');
  const pending = { step: 'approve' as const, state: secret(), verifier: secret(), installed };
  const challenge = createHash('sha256').update(pending.verifier).digest('base64url');
  return { pending, challenge };
}

export function readPending(raw: string | undefined): Pending | null {
  try {
    const value = JSON.parse(raw ?? '') as Partial<Record<string, unknown>> | null;
    if (value?.step === 'install') return { step: 'install' };
    if (value?.step !== 'approve') return null;
    const { state, verifier, installed } = value;
    if (typeof state !== 'string' || typeof verifier !== 'string' || !state) return null;
    return { step: 'approve', state, verifier, installed: installed === true };
  } catch {
    return null;
  }
}

/** Where an approval leads. `install` sends them on to GitHub, once. */
export function afterApproval(linked: Linked, installed: boolean): Notice | 'install' {
  if (linked.connected.length) return 'connected';
  if (linked.taken.length) return 'taken';
  if (!installed) return 'install';
  return linked.organizations.length ? 'organization' : 'missing';
}
