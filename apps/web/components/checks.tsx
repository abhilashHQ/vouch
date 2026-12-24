import { ShieldAlert, TriangleAlert } from 'lucide-react';
import { withAppName } from '@/lib/brand';
import { blocks, warnings } from '@/lib/ship';
import type { Finding, Run } from '@/lib/types';
import { AskToFix } from './ask-to-fix';
import { Note } from './note';

function Findings({ findings }: { findings: Finding[] }) {
  return (
    <ul className="grid gap-1 [overflow-wrap:anywhere]">
      {findings.map((f) => (
        <li key={`${f.kind}-${f.file}-${f.line ?? ''}`}>{withAppName(f.message)}</li>
      ))}
    </ul>
  );
}

/** The findings on a turn's diff. `fixable` while nothing newer has replaced it. */
export function Checks({ run, fixable }: { run: Run; fixable: boolean }) {
  const findings = run.checks ?? [];
  const blocked = blocks(findings);
  const warned = warnings(findings);
  return (
    <>
      {blocked.length > 0 && (
        <Note tone="bad" Icon={ShieldAlert} title="These changes can't be committed yet">
          <Findings findings={blocked} />
          {fixable && run.sessionId && (
            <AskToFix sessionId={run.sessionId} findings={blocked} mode={run.mode} />
          )}
        </Note>
      )}
      {warned.length > 0 && (
        <Note tone="wait" Icon={TriangleAlert} title="Worth a look before committing">
          <Findings findings={warned} />
        </Note>
      )}
    </>
  );
}
