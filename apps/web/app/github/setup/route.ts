import { redirect } from 'next/navigation';
import { settingsUrl, startApproval, takePending } from '@/lib/github-flow';
import { requireSession } from '@/lib/session';

/** Where GitHub returns after an install. Its installation_id can be forged, so it is ignored. */
export async function GET() {
  await requireSession();
  const pending = await takePending();
  if (pending?.step !== 'install') redirect(settingsUrl());
  redirect(await startApproval({ installed: true, pickAccount: false }));
}
