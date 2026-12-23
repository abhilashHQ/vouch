'use client';

import { FilePlusCorner, FlaskConical, Pencil, Terminal, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { decideApprovalAction } from '@/app/actions';
import { APP_NAME } from '@/lib/brand';
import type { Approval } from '@/lib/types';
import { button, card } from '@/lib/ui';
import { Output } from './note';
import { EditPreview } from './work-log';

const str = (v: unknown) => (typeof v === 'string' ? v : '');

function ask({ tool, args }: Approval): { Icon: LucideIcon; what: ReactNode; body?: ReactNode } {
  const a = args ?? {};
  const path = <span className="font-mono text-xs">{str(a.path)}</span>;
  switch (tool) {
    case 'run_command':
      return { Icon: Terminal, what: 'run a command', body: <Output>{str(a.command)}</Output> };
    case 'run_tests':
      return { Icon: FlaskConical, what: 'run the tests' };
    case 'str_replace_edit':
      return { Icon: Pencil, what: <>edit {path}</>, body: <EditPreview args={a} /> };
    case 'create_file':
      return {
        Icon: FilePlusCorner,
        what: <>create {path}</>,
        body: <Output className="max-h-60">{str(a.content)}</Output>,
      };
    default:
      return { Icon: Terminal, what: <>use {tool}</> };
  }
}

export function ApprovalCard({ approval }: { approval: Approval }) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const { Icon, what, body } = ask(approval);

  const decide = async (decision: 'allow' | 'allow_turn' | 'deny') => {
    setSending(true);
    setError(undefined);
    const res = await decideApprovalAction(approval.id, decision);
    if (res.error) {
      setError(res.error);
      setSending(false);
    }
  };

  return (
    <section className={`${card} !border-wait/45`}>
      <h3 role="status" className="flex min-h-11 items-center gap-2 px-4 py-3 font-medium">
        <Icon aria-hidden className="size-4 shrink-0 text-wait" />
        <span className="min-w-0 [overflow-wrap:anywhere]">
          {APP_NAME} wants to {what}
        </span>
      </h3>
      {body && <div className="px-4">{body}</div>}
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <button disabled={sending} onClick={() => void decide('allow')} className={button('brand')}>
          Approve
        </button>
        <button
          disabled={sending}
          onClick={() => void decide('allow_turn')}
          className={button('secondary')}
        >
          Allow for this turn
        </button>
        <button
          disabled={sending}
          onClick={() => void decide('deny')}
          className={button('secondary')}
        >
          Deny
        </button>
      </div>
      <p
        className={`px-4 pb-4 text-xs ${error ? 'text-bad' : 'text-muted'}`}
        role={error ? 'alert' : undefined}
      >
        {error ?? 'Denied on its own after 10 minutes'}
      </p>
    </section>
  );
}
