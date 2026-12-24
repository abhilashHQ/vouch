'use client';

import {
  FileCode,
  GitPullRequest,
  Pencil,
  Search,
  ShieldCheck,
  Terminal,
  type LucideIcon,
} from 'lucide-react';
import { useState } from 'react';

type Kind = 'Read' | 'Edit' | 'Run' | 'Retest';
type Verdict = 'ask' | 'off';
const STEPS: [Kind, LucideIcon, string][] = [
  ['Read', Search, 'team roles'],
  ['Read', FileCode, 'src/teams'],
  ['Edit', Pencil, 'create.ts'],
  ['Edit', Pencil, 'accept.ts'],
  ['Run', Terminal, 'pnpm test'],
  ['Edit', Pencil, 'teams.ts'],
  ['Run', Terminal, 'pnpm test'],
  ['Retest', ShieldCheck, 'clean copy'],
];
const MODES: { name: string; text: string; rules: Partial<Record<Kind, Verdict>> }[] = [
  {
    name: 'Plan',
    text: 'Reads as much as it needs, then hands you a plan. It changes nothing.',
    rules: { Edit: 'off', Run: 'off', Retest: 'off' },
  },
  {
    name: 'Ask before acting',
    text: 'Stops before every edit and every command. Good for code you worry about.',
    rules: { Edit: 'ask', Run: 'ask' },
  },
  {
    name: 'Accept edits',
    text: 'Writes freely, and stops before it runs anything.',
    rules: { Run: 'ask' },
  },
  {
    name: 'Auto',
    text: 'Works straight through and comes back when the tests have run.',
    rules: {},
  },
];
const WORDS = { ask: 'Asks you', off: 'Skipped', go: 'Runs' };

export function Modes() {
  const [on, setOn] = useState(2);
  const mode = MODES[on]!;
  const plan = on === 0;
  return (
    <>
      <div className="head split-head">
        <div>
          <h2>Set how far it goes alone</h2>
          <p className="lead" aria-live="polite">
            {mode.text}
          </p>
        </div>
        <div className="segments" role="group" aria-label="Mode">
          {MODES.map((m, i) => (
            <button key={m.name} type="button" aria-pressed={i === on} onClick={() => setOn(i)}>
              {m.name}
            </button>
          ))}
        </div>
      </div>
      <ol className="run">
        {STEPS.map(([kind, Icon, target], i) => {
          const verdict = mode.rules[kind] ?? 'go';
          return (
            <li key={i} className={verdict}>
              <Icon size={16} />
              <span className="mono cut">{target}</span>
              <b>{kind}</b>
              <span>{WORDS[verdict]}</span>
            </li>
          );
        })}
        <li className={plan ? 'off' : 'you'}>
          <GitPullRequest size={16} />
          <span className="mono cut">to main</span>
          <b>Create PR</b>
          <span>{plan ? 'Skipped' : 'Always you'}</span>
        </li>
      </ol>
    </>
  );
}
