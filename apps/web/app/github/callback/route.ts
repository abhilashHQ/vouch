import { redirect } from 'next/navigation';
import type { NextRequest } from 'next/server';
import { approveGitHub } from '@/lib/api';
import { afterApproval } from '@/lib/github-connect';
import { callbackUrl, setPending, settingsUrl, takePending } from '@/lib/github-flow';
import { requireSession } from '@/lib/session';

export async function GET(request: NextRequest) {
  await requireSession();
  const query = request.nextUrl.searchParams;
  const pending = await takePending();
  if (pending?.step !== 'approve' || query.get('state') !== pending.state) {
    redirect(settingsUrl('expired'));
  }
  const code = query.get('code');
  if (!code) redirect(settingsUrl(query.get('error') === 'access_denied' ? 'denied' : 'failed'));

  const res = await approveGitHub({
    code,
    redirectUri: await callbackUrl(),
    codeVerifier: pending.verifier,
  });
  if (!res.ok) {
    console.error('github connect:', res.body.message ?? res.body.error);
    redirect(settingsUrl('failed'));
  }
  const next = afterApproval(res.data, pending.installed);
  if (next !== 'install') redirect(settingsUrl(next));
  await setPending({ step: 'install' });
  redirect(res.data.installUrl);
}
