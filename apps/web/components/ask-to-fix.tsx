'use client';

import { useActionState } from 'react';
import { sendMessageAction } from '@/app/actions';
import type { Finding, FormState, RunMode } from '@/lib/types';
import { button } from '@/lib/ui';

const fix = (f: Finding) =>
  f.line
    ? `remove the secret from ${f.file} (line ${f.line})`
    : `take ${f.file} out of this change`;

/** Sends the obvious reply to a blocked change, in the mode the turn ran in. */
export function AskToFix({
  sessionId,
  findings,
  mode,
}: {
  sessionId: string;
  findings: Finding[];
  mode: RunMode;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    sendMessageAction.bind(null, sessionId),
    {},
  );
  const text = findings.map(fix).join(', and ');
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <input type="hidden" name="mode" value={mode} />
      <input
        type="hidden"
        name="message"
        value={`${text.charAt(0).toUpperCase()}${text.slice(1)}. Leave the rest as it is.`}
      />
      <button disabled={pending} className={button('secondary')}>
        Ask it to fix this
      </button>
      {state.error && <span className="text-xs text-bad">{state.error}</span>}
    </form>
  );
}
