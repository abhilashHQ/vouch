import 'server-only';
import { cookies, headers } from 'next/headers';
import { authorizeGitHub } from './api';
import {
  CONNECT_COOKIE,
  newApproval,
  readPending,
  type Notice,
  type Pending,
} from './github-connect';

const MAX_AGE = { approve: 10 * 60, install: 60 * 60 };

export const settingsUrl = (notice?: Notice) =>
  notice ? `/settings?github=${notice}` : '/settings';

/** GitHub only honours addresses registered on the App, so a forged host header leads nowhere. */
export async function callbackUrl(): Promise<string> {
  const h = await headers();
  const first = (name: string) => h.get(name)?.split(',')[0]?.trim();
  const host = first('x-forwarded-host') ?? first('host') ?? 'localhost:3000';
  return `${first('x-forwarded-proto') ?? 'http'}://${host}/github/callback`;
}

export async function setPending(pending: Pending): Promise<void> {
  (await cookies()).set(CONNECT_COOKIE, JSON.stringify(pending), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/github',
    maxAge: MAX_AGE[pending.step],
  });
}

/** Reads the pending step and clears it, so an approval link works once. */
export async function takePending(): Promise<Pending | null> {
  const jar = await cookies();
  const pending = readPending(jar.get(CONNECT_COOKIE)?.value);
  jar.delete({ name: CONNECT_COOKIE, path: '/github' });
  return pending;
}

/** Starts an approval and returns where to send the browser. */
export async function startApproval(opts: {
  installed: boolean;
  pickAccount: boolean;
}): Promise<string> {
  const { pending, challenge } = newApproval(opts.installed);
  const res = await authorizeGitHub({
    state: pending.state,
    redirectUri: await callbackUrl(),
    codeChallenge: challenge,
    pickAccount: String(opts.pickAccount),
  });
  if (!res.ok) {
    console.error('github connect:', res.body.message ?? res.body.error);
    return settingsUrl('failed');
  }
  await setPending(pending);
  return res.data.url;
}
